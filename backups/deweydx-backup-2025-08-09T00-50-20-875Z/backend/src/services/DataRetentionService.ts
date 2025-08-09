/**
 * Data Retention Service
 * Manages data retention and deletion policies for sensitive information
 */

import { logger } from '../utils/logger';
import { auditLogService, AuditContext } from './AuditLogService';
import { secureDeletionService } from './SecureDeletionService';

export type RetentionPolicy = 
  | 'ID_IMAGES'
  | 'EXTRACTED_DATA'
  | 'PROCESSING_LOGS'
  | 'AUDIT_LOGS'
  | 'CONSENT_RECORDS'
  | 'TEMPORARY_FILES';

export interface RetentionRule {
  policy: RetentionPolicy;
  retentionDays: number;
  autoDelete: boolean;
  requiresApproval: boolean;
  description: string;
}

export interface DeletionSchedule {
  id: string;
  userId: string;
  policy: RetentionPolicy;
  scheduledDate: Date;
  reason: string;
  status: 'SCHEDULED' | 'APPROVED' | 'EXECUTED' | 'CANCELLED';
  approvedBy?: string;
  executedAt?: Date;
  metadata?: Record<string, any>;
}

export interface DataRetentionStats {
  totalRecords: number;
  scheduledDeletions: number;
  executedDeletions: number;
  retentionPolicies: Record<RetentionPolicy, {
    activeRecords: number;
    expiredRecords: number;
    scheduledDeletions: number;
  }>;
}

/**
 * Service for managing data retention and deletion policies
 */
export class DataRetentionService {
  private retentionRules: Map<RetentionPolicy, RetentionRule> = new Map();
  private deletionSchedules: Map<string, DeletionSchedule> = new Map();
  private userDataRecords: Map<string, { policy: RetentionPolicy; createdAt: Date; metadata?: any }[]> = new Map();

  constructor() {
    this.initializeRetentionRules();
    this.startRetentionScheduler();
  }

  /**
   * Initialize default retention rules
   */
  private initializeRetentionRules(): void {
    const rules: RetentionRule[] = [
      {
        policy: 'ID_IMAGES',
        retentionDays: 90, // 3 months
        autoDelete: false, // Require approval for ID image deletion
        requiresApproval: true,
        description: 'ID document images stored for verification purposes'
      },
      {
        policy: 'EXTRACTED_DATA',
        retentionDays: 2555, // 7 years (legal requirement)
        autoDelete: false,
        requiresApproval: true,
        description: 'Personal information extracted from ID documents'
      },
      {
        policy: 'PROCESSING_LOGS',
        retentionDays: 365, // 1 year
        autoDelete: true,
        requiresApproval: false,
        description: 'OCR processing and system operation logs'
      },
      {
        policy: 'AUDIT_LOGS',
        retentionDays: 2555, // 7 years (compliance requirement)
        autoDelete: false,
        requiresApproval: true,
        description: 'Security and access audit logs'
      },
      {
        policy: 'CONSENT_RECORDS',
        retentionDays: 2555, // 7 years (legal requirement)
        autoDelete: false,
        requiresApproval: true,
        description: 'User consent and privacy preference records'
      },
      {
        policy: 'TEMPORARY_FILES',
        retentionDays: 1, // 24 hours
        autoDelete: true,
        requiresApproval: false,
        description: 'Temporary files created during processing'
      }
    ];

    rules.forEach(rule => {
      this.retentionRules.set(rule.policy, rule);
    });

    logger.info('Data retention service initialized', {
      policiesCount: rules.length
    });
  }

  /**
   * Register data record for retention tracking
   */
  registerDataRecord(
    userId: string,
    policy: RetentionPolicy,
    metadata?: any
  ): void {
    const userRecords = this.userDataRecords.get(userId) || [];
    
    userRecords.push({
      policy,
      createdAt: new Date(),
      metadata
    });

    this.userDataRecords.set(userId, userRecords);

    logger.debug('Data record registered for retention', {
      userId,
      policy,
      totalRecords: userRecords.length
    });
  }

  /**
   * Schedule data deletion based on retention policy
   */
  async scheduleDataDeletion(
    userId: string,
    policy: RetentionPolicy,
    reason: string = 'retention_policy',
    auditContext?: AuditContext
  ): Promise<DeletionSchedule> {
    try {
      const rule = this.retentionRules.get(policy);
      if (!rule) {
        throw new Error(`No retention rule found for policy: ${policy}`);
      }

      const scheduledDate = new Date();
      scheduledDate.setDate(scheduledDate.getDate() + rule.retentionDays);

      const scheduleId = this.generateScheduleId();
      const schedule: DeletionSchedule = {
        id: scheduleId,
        userId,
        policy,
        scheduledDate,
        reason,
        status: rule.requiresApproval ? 'SCHEDULED' : 'APPROVED',
        metadata: {
          autoDelete: rule.autoDelete,
          requiresApproval: rule.requiresApproval,
          createdAt: new Date().toISOString()
        }
      };

      this.deletionSchedules.set(scheduleId, schedule);

      // Log scheduling
      if (auditContext) {
        await auditLogService.logEvent(
          'IMAGE_DELETE',
          'data_retention',
          auditContext,
          {
            scheduleId,
            policy,
            scheduledDate: scheduledDate.toISOString(),
            reason,
            requiresApproval: rule.requiresApproval
          },
          true
        );
      }

      logger.info('Data deletion scheduled', {
        scheduleId,
        userId,
        policy,
        scheduledDate: scheduledDate.toISOString(),
        requiresApproval: rule.requiresApproval
      });

      return schedule;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Failed to schedule data deletion', {
        userId,
        policy,
        error: errorMessage
      });

      if (auditContext) {
        await auditLogService.logEvent(
          'SYSTEM_ERROR',
          'data_retention',
          auditContext,
          {
            policy,
            reason,
            error: errorMessage
          },
          false,
          errorMessage
        );
      }

      throw new Error(`Failed to schedule data deletion: ${errorMessage}`);
    }
  }

  /**
   * Approve scheduled deletion
   */
  async approveDeletion(
    scheduleId: string,
    approvedBy: string,
    auditContext?: AuditContext
  ): Promise<boolean> {
    try {
      const schedule = this.deletionSchedules.get(scheduleId);
      if (!schedule) {
        throw new Error(`Deletion schedule not found: ${scheduleId}`);
      }

      if (schedule.status !== 'SCHEDULED') {
        throw new Error(`Cannot approve deletion in status: ${schedule.status}`);
      }

      schedule.status = 'APPROVED';
      schedule.approvedBy = approvedBy;

      // Log approval
      if (auditContext) {
        await auditLogService.logEvent(
          'IMAGE_DELETE',
          'data_retention',
          auditContext,
          {
            scheduleId,
            policy: schedule.policy,
            approvedBy,
            action: 'approve_deletion'
          },
          true
        );
      }

      logger.info('Data deletion approved', {
        scheduleId,
        userId: schedule.userId,
        policy: schedule.policy,
        approvedBy
      });

      return true;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Failed to approve deletion', {
        scheduleId,
        error: errorMessage
      });

      if (auditContext) {
        await auditLogService.logEvent(
          'SYSTEM_ERROR',
          'data_retention',
          auditContext,
          {
            scheduleId,
            action: 'approve_deletion',
            error: errorMessage
          },
          false,
          errorMessage
        );
      }

      return false;
    }
  }

  /**
   * Execute scheduled deletions
   */
  async executeScheduledDeletions(auditContext?: AuditContext): Promise<number> {
    const now = new Date();
    let executedCount = 0;

    try {
      for (const [scheduleId, schedule] of this.deletionSchedules.entries()) {
        if (
          schedule.status === 'APPROVED' &&
          schedule.scheduledDate <= now
        ) {
          try {
            await this.executeDeletion(schedule, auditContext);
            schedule.status = 'EXECUTED';
            schedule.executedAt = new Date();
            executedCount++;
          } catch (error) {
            logger.error('Failed to execute scheduled deletion', {
              scheduleId,
              userId: schedule.userId,
              policy: schedule.policy,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }
      }

      if (executedCount > 0) {
        logger.info('Scheduled deletions executed', {
          executedCount
        });
      }

      return executedCount;

    } catch (error) {
      logger.error('Failed to execute scheduled deletions', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return executedCount;
    }
  }

  /**
   * Execute individual deletion
   */
  private async executeDeletion(
    schedule: DeletionSchedule,
    auditContext?: AuditContext
  ): Promise<void> {
    const { userId, policy } = schedule;

    switch (policy) {
      case 'ID_IMAGES':
        await this.deleteIDImages(userId, auditContext);
        break;
      
      case 'EXTRACTED_DATA':
        await this.deleteExtractedData(userId, auditContext);
        break;
      
      case 'PROCESSING_LOGS':
        await this.deleteProcessingLogs(userId, auditContext);
        break;
      
      case 'TEMPORARY_FILES':
        await this.deleteTemporaryFiles(userId, auditContext);
        break;
      
      default:
        logger.warn('Unknown deletion policy', { policy });
    }

    // Remove user data records for this policy
    const userRecords = this.userDataRecords.get(userId) || [];
    const filteredRecords = userRecords.filter(record => record.policy !== policy);
    this.userDataRecords.set(userId, filteredRecords);

    // Log deletion execution
    if (auditContext) {
      await auditLogService.logImageDeletion(
        userId,
        `${policy}_${userId}`,
        'retention_policy',
        auditContext,
        true
      );
    }
  }

  /**
   * Delete ID images for user
   */
  private async deleteIDImages(userId: string, auditContext?: AuditContext): Promise<void> {
    // In a real implementation, this would delete from cloud storage
    logger.info('Deleting ID images', { userId });
    
    // Simulate secure deletion
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Delete extracted data for user
   */
  private async deleteExtractedData(userId: string, auditContext?: AuditContext): Promise<void> {
    // In a real implementation, this would delete from database
    logger.info('Deleting extracted data', { userId });
    
    // Simulate secure deletion
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Delete processing logs for user
   */
  private async deleteProcessingLogs(userId: string, auditContext?: AuditContext): Promise<void> {
    // In a real implementation, this would delete from database
    logger.info('Deleting processing logs', { userId });
    
    // Simulate secure deletion
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Delete temporary files for user
   */
  private async deleteTemporaryFiles(userId: string, auditContext?: AuditContext): Promise<void> {
    // Use secure deletion service for temporary files
    const tempDir = process.env.TEMP_DIR || '/tmp';
    await secureDeletionService.cleanupTempFiles(tempDir, 24, { auditContext });
  }

  /**
   * Get retention policy for data type
   */
  getRetentionPolicy(policy: RetentionPolicy): RetentionRule | undefined {
    return this.retentionRules.get(policy);
  }

  /**
   * Update retention policy
   */
  updateRetentionPolicy(policy: RetentionPolicy, updates: Partial<RetentionRule>): void {
    const currentRule = this.retentionRules.get(policy);
    if (currentRule) {
      const updatedRule = { ...currentRule, ...updates };
      this.retentionRules.set(policy, updatedRule);
      
      logger.info('Retention policy updated', {
        policy,
        updates
      });
    }
  }

  /**
   * Get user's scheduled deletions
   */
  getUserScheduledDeletions(userId: string): DeletionSchedule[] {
    return Array.from(this.deletionSchedules.values())
      .filter(schedule => schedule.userId === userId);
  }

  /**
   * Cancel scheduled deletion
   */
  async cancelScheduledDeletion(
    scheduleId: string,
    reason: string,
    auditContext?: AuditContext
  ): Promise<boolean> {
    try {
      const schedule = this.deletionSchedules.get(scheduleId);
      if (!schedule) {
        return false;
      }

      if (schedule.status === 'EXECUTED') {
        throw new Error('Cannot cancel already executed deletion');
      }

      schedule.status = 'CANCELLED';
      schedule.metadata = {
        ...schedule.metadata,
        cancelledAt: new Date().toISOString(),
        cancelReason: reason
      };

      // Log cancellation
      if (auditContext) {
        await auditLogService.logEvent(
          'IMAGE_DELETE',
          'data_retention',
          auditContext,
          {
            scheduleId,
            policy: schedule.policy,
            action: 'cancel_deletion',
            reason
          },
          true
        );
      }

      logger.info('Scheduled deletion cancelled', {
        scheduleId,
        userId: schedule.userId,
        policy: schedule.policy,
        reason
      });

      return true;

    } catch (error) {
      logger.error('Failed to cancel scheduled deletion', {
        scheduleId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Get data retention statistics
   */
  getRetentionStats(): DataRetentionStats {
    const stats: DataRetentionStats = {
      totalRecords: 0,
      scheduledDeletions: 0,
      executedDeletions: 0,
      retentionPolicies: {} as any
    };

    // Initialize policy stats
    for (const policy of this.retentionRules.keys()) {
      stats.retentionPolicies[policy] = {
        activeRecords: 0,
        expiredRecords: 0,
        scheduledDeletions: 0
      };
    }

    // Count user data records
    for (const userRecords of this.userDataRecords.values()) {
      stats.totalRecords += userRecords.length;
      
      userRecords.forEach(record => {
        const policyStats = stats.retentionPolicies[record.policy];
        if (policyStats) {
          const rule = this.retentionRules.get(record.policy);
          if (rule) {
            const expiryDate = new Date(record.createdAt);
            expiryDate.setDate(expiryDate.getDate() + rule.retentionDays);
            
            if (expiryDate <= new Date()) {
              policyStats.expiredRecords++;
            } else {
              policyStats.activeRecords++;
            }
          }
        }
      });
    }

    // Count scheduled deletions
    for (const schedule of this.deletionSchedules.values()) {
      if (schedule.status === 'SCHEDULED' || schedule.status === 'APPROVED') {
        stats.scheduledDeletions++;
        const policyStats = stats.retentionPolicies[schedule.policy];
        if (policyStats) {
          policyStats.scheduledDeletions++;
        }
      } else if (schedule.status === 'EXECUTED') {
        stats.executedDeletions++;
      }
    }

    return stats;
  }

  /**
   * Start retention scheduler
   */
  private startRetentionScheduler(): void {
    // Run every 6 hours
    setInterval(async () => {
      try {
        await this.executeScheduledDeletions();
      } catch (error) {
        logger.error('Retention scheduler error', {
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }, 6 * 60 * 60 * 1000);

    logger.info('Retention scheduler started');
  }

  /**
   * Generate unique schedule ID
   */
  private generateScheduleId(): string {
    return `schedule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
export const dataRetentionService = new DataRetentionService();