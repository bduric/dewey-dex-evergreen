/**
 * Audit Log Service
 * Provides comprehensive audit logging for image access and security events
 */

import { logger } from '../utils/logger';

export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  userId?: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  details: Record<string, any>;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  success: boolean;
  errorMessage?: string;
}

export type AuditAction = 
  | 'IMAGE_UPLOAD'
  | 'IMAGE_ACCESS'
  | 'IMAGE_DOWNLOAD'
  | 'IMAGE_DELETE'
  | 'IMAGE_ENCRYPT'
  | 'IMAGE_DECRYPT'
  | 'OCR_PROCESS'
  | 'DATA_EXTRACT'
  | 'USER_LOGIN'
  | 'USER_LOGOUT'
  | 'PERMISSION_CHECK'
  | 'SECURITY_VIOLATION'
  | 'SYSTEM_ERROR';

export interface AuditContext {
  userId?: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

/**
 * Audit Log Service for tracking security-sensitive operations
 */
export class AuditLogService {
  private logs: AuditLogEntry[] = [];
  private readonly MAX_LOGS = 10000; // Keep last 10k logs in memory
  private readonly LOG_RETENTION_DAYS = 90;

  /**
   * Log an audit event
   */
  async logEvent(
    action: AuditAction,
    resource: string,
    context: AuditContext,
    details: Record<string, any> = {},
    success: boolean = true,
    errorMessage?: string
  ): Promise<void> {
    try {
      const entry: AuditLogEntry = {
        id: this.generateId(),
        timestamp: new Date(),
        userId: context.userId,
        sessionId: context.sessionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        action,
        resource,
        resourceId: details.resourceId,
        details: this.sanitizeDetails(details),
        severity: this.determineSeverity(action, success),
        success,
        errorMessage
      };

      // Add to in-memory logs
      this.logs.push(entry);
      
      // Trim logs if exceeding max
      if (this.logs.length > this.MAX_LOGS) {
        this.logs = this.logs.slice(-this.MAX_LOGS);
      }

      // Log to application logger
      const logLevel = this.getLogLevel(entry.severity);
      logger[logLevel]('Audit Event', {
        auditId: entry.id,
        action: entry.action,
        resource: entry.resource,
        userId: entry.userId,
        success: entry.success,
        details: entry.details,
        errorMessage: entry.errorMessage
      });

      // In production, you would also persist to database
      await this.persistToDatabase(entry);

    } catch (error) {
      logger.error('Failed to log audit event', {
        action,
        resource,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Log image upload event
   */
  async logImageUpload(
    userId: string,
    filename: string,
    fileSize: number,
    context: AuditContext,
    success: boolean = true,
    errorMessage?: string
  ): Promise<void> {
    await this.logEvent(
      'IMAGE_UPLOAD',
      'id_image',
      context,
      {
        filename,
        fileSize,
        encrypted: true
      },
      success,
      errorMessage
    );
  }

  /**
   * Log image access event
   */
  async logImageAccess(
    userId: string,
    imageId: string,
    accessType: 'view' | 'download' | 'process',
    context: AuditContext,
    success: boolean = true,
    errorMessage?: string
  ): Promise<void> {
    await this.logEvent(
      'IMAGE_ACCESS',
      'id_image',
      context,
      {
        resourceId: imageId,
        accessType,
        targetUserId: userId
      },
      success,
      errorMessage
    );
  }

  /**
   * Log image deletion event
   */
  async logImageDeletion(
    userId: string,
    imageId: string,
    reason: string,
    context: AuditContext,
    success: boolean = true,
    errorMessage?: string
  ): Promise<void> {
    await this.logEvent(
      'IMAGE_DELETE',
      'id_image',
      context,
      {
        resourceId: imageId,
        targetUserId: userId,
        reason
      },
      success,
      errorMessage
    );
  }

  /**
   * Log encryption/decryption events
   */
  async logEncryptionEvent(
    action: 'encrypt' | 'decrypt',
    resourceId: string,
    context: AuditContext,
    success: boolean = true,
    errorMessage?: string
  ): Promise<void> {
    await this.logEvent(
      action === 'encrypt' ? 'IMAGE_ENCRYPT' : 'IMAGE_DECRYPT',
      'id_image',
      context,
      {
        resourceId,
        algorithm: 'AES-GCM'
      },
      success,
      errorMessage
    );
  }

  /**
   * Log OCR processing events
   */
  async logOCRProcessing(
    userId: string,
    imageId: string,
    processingTime: number,
    confidence: number,
    context: AuditContext,
    success: boolean = true,
    errorMessage?: string
  ): Promise<void> {
    await this.logEvent(
      'OCR_PROCESS',
      'id_image',
      context,
      {
        resourceId: imageId,
        targetUserId: userId,
        processingTime,
        confidence
      },
      success,
      errorMessage
    );
  }

  /**
   * Log security violations
   */
  async logSecurityViolation(
    violationType: string,
    resource: string,
    context: AuditContext,
    details: Record<string, any> = {}
  ): Promise<void> {
    await this.logEvent(
      'SECURITY_VIOLATION',
      resource,
      context,
      {
        violationType,
        ...details
      },
      false
    );
  }

  /**
   * Get audit logs for a user
   */
  async getUserAuditLogs(
    userId: string,
    startDate?: Date,
    endDate?: Date,
    actions?: AuditAction[]
  ): Promise<AuditLogEntry[]> {
    try {
      let filteredLogs = this.logs.filter(log => log.userId === userId);

      if (startDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp >= startDate);
      }

      if (endDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp <= endDate);
      }

      if (actions && actions.length > 0) {
        filteredLogs = filteredLogs.filter(log => actions.includes(log.action));
      }

      return filteredLogs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    } catch (error) {
      logger.error('Failed to retrieve user audit logs', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return [];
    }
  }

  /**
   * Get audit logs for a resource
   */
  async getResourceAuditLogs(
    resource: string,
    resourceId?: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<AuditLogEntry[]> {
    try {
      let filteredLogs = this.logs.filter(log => log.resource === resource);

      if (resourceId) {
        filteredLogs = filteredLogs.filter(log => log.resourceId === resourceId);
      }

      if (startDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp >= startDate);
      }

      if (endDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp <= endDate);
      }

      return filteredLogs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    } catch (error) {
      logger.error('Failed to retrieve resource audit logs', {
        resource,
        resourceId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return [];
    }
  }

  /**
   * Get security violation logs
   */
  async getSecurityViolations(
    startDate?: Date,
    endDate?: Date,
    severity?: AuditLogEntry['severity']
  ): Promise<AuditLogEntry[]> {
    try {
      let filteredLogs = this.logs.filter(log => 
        log.action === 'SECURITY_VIOLATION' || !log.success
      );

      if (startDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp >= startDate);
      }

      if (endDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp <= endDate);
      }

      if (severity) {
        filteredLogs = filteredLogs.filter(log => log.severity === severity);
      }

      return filteredLogs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    } catch (error) {
      logger.error('Failed to retrieve security violations', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return [];
    }
  }

  /**
   * Get audit statistics
   */
  async getAuditStats(startDate?: Date, endDate?: Date): Promise<{
    totalEvents: number;
    successfulEvents: number;
    failedEvents: number;
    securityViolations: number;
    actionBreakdown: Record<AuditAction, number>;
    severityBreakdown: Record<string, number>;
  }> {
    try {
      let filteredLogs = this.logs;

      if (startDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp >= startDate);
      }

      if (endDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp <= endDate);
      }

      const stats = {
        totalEvents: filteredLogs.length,
        successfulEvents: filteredLogs.filter(log => log.success).length,
        failedEvents: filteredLogs.filter(log => !log.success).length,
        securityViolations: filteredLogs.filter(log => log.action === 'SECURITY_VIOLATION').length,
        actionBreakdown: {} as Record<AuditAction, number>,
        severityBreakdown: {} as Record<string, number>
      };

      // Calculate action breakdown
      filteredLogs.forEach(log => {
        stats.actionBreakdown[log.action] = (stats.actionBreakdown[log.action] || 0) + 1;
        stats.severityBreakdown[log.severity] = (stats.severityBreakdown[log.severity] || 0) + 1;
      });

      return stats;

    } catch (error) {
      logger.error('Failed to calculate audit statistics', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      return {
        totalEvents: 0,
        successfulEvents: 0,
        failedEvents: 0,
        securityViolations: 0,
        actionBreakdown: {} as Record<AuditAction, number>,
        severityBreakdown: {}
      };
    }
  }

  /**
   * Clean up old audit logs
   */
  async cleanupOldLogs(): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.LOG_RETENTION_DAYS);

      const initialCount = this.logs.length;
      this.logs = this.logs.filter(log => log.timestamp >= cutoffDate);
      const deletedCount = initialCount - this.logs.length;

      if (deletedCount > 0) {
        logger.info('Cleaned up old audit logs', {
          deletedCount,
          retentionDays: this.LOG_RETENTION_DAYS
        });
      }

      return deletedCount;

    } catch (error) {
      logger.error('Failed to cleanup old audit logs', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return 0;
    }
  }

  /**
   * Generate unique ID for audit entries
   */
  private generateId(): string {
    return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Determine severity based on action and success
   */
  private determineSeverity(action: AuditAction, success: boolean): AuditLogEntry['severity'] {
    if (!success) {
      switch (action) {
        case 'SECURITY_VIOLATION':
          return 'CRITICAL';
        case 'IMAGE_ACCESS':
        case 'IMAGE_DOWNLOAD':
        case 'USER_LOGIN':
          return 'HIGH';
        case 'IMAGE_UPLOAD':
        case 'IMAGE_DELETE':
        case 'OCR_PROCESS':
          return 'MEDIUM';
        default:
          return 'LOW';
      }
    }

    switch (action) {
      case 'SECURITY_VIOLATION':
        return 'CRITICAL';
      case 'IMAGE_DELETE':
      case 'USER_LOGIN':
      case 'USER_LOGOUT':
        return 'MEDIUM';
      case 'IMAGE_ACCESS':
      case 'IMAGE_DOWNLOAD':
      case 'PERMISSION_CHECK':
        return 'LOW';
      default:
        return 'LOW';
    }
  }

  /**
   * Get log level for severity
   */
  private getLogLevel(severity: AuditLogEntry['severity']): 'info' | 'warn' | 'error' {
    switch (severity) {
      case 'CRITICAL':
      case 'HIGH':
        return 'error';
      case 'MEDIUM':
        return 'warn';
      default:
        return 'info';
    }
  }

  /**
   * Sanitize details to remove sensitive information
   */
  private sanitizeDetails(details: Record<string, any>): Record<string, any> {
    const sanitized = { ...details };
    
    // Remove or mask sensitive fields
    const sensitiveFields = ['password', 'token', 'key', 'secret', 'ssn', 'creditCard'];
    
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    // Truncate long strings
    Object.keys(sanitized).forEach(key => {
      if (typeof sanitized[key] === 'string' && sanitized[key].length > 1000) {
        sanitized[key] = sanitized[key].substring(0, 1000) + '...[TRUNCATED]';
      }
    });

    return sanitized;
  }

  /**
   * Persist audit log to database (placeholder for production implementation)
   */
  private async persistToDatabase(entry: AuditLogEntry): Promise<void> {
    // In production, implement database persistence
    // For now, we'll just log that we would persist
    logger.debug('Would persist audit log to database', {
      auditId: entry.id,
      action: entry.action,
      resource: entry.resource
    });
  }
}

// Export singleton instance
export const auditLogService = new AuditLogService();