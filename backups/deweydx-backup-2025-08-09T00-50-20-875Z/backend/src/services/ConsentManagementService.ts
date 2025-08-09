/**
 * Consent Management Service
 * Manages user consent for ID processing and data handling
 */

import { logger } from '../utils/logger';
import { auditLogService, AuditContext } from './AuditLogService';

export type ConsentType = 
  | 'ID_PROCESSING'
  | 'DATA_STORAGE'
  | 'OCR_ANALYSIS'
  | 'MARKETING'
  | 'ANALYTICS'
  | 'THIRD_PARTY_SHARING';

export type ConsentStatus = 'GRANTED' | 'DENIED' | 'WITHDRAWN' | 'EXPIRED';

export interface ConsentRecord {
  id: string;
  userId: string;
  consentType: ConsentType;
  status: ConsentStatus;
  version: string;
  grantedAt: Date;
  expiresAt?: Date;
  withdrawnAt?: Date;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

export interface ConsentRequest {
  userId: string;
  consentType: ConsentType;
  version: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

/**
 * Service for managing user consent for data processing
 */
export class ConsentManagementService {
  private consents: Map<string, ConsentRecord[]> = new Map();
  private consentVersions: Map<ConsentType, string> = new Map();
  private readonly CONSENT_EXPIRY_DAYS = 365; // 1 year

  constructor() {
    this.initializeConsentVersions();
  }

  /**
   * Initialize current consent versions
   */
  private initializeConsentVersions(): void {
    this.consentVersions.set('ID_PROCESSING', '1.0');
    this.consentVersions.set('DATA_STORAGE', '1.0');
    this.consentVersions.set('OCR_ANALYSIS', '1.0');
    this.consentVersions.set('MARKETING', '1.0');
    this.consentVersions.set('ANALYTICS', '1.0');
    this.consentVersions.set('THIRD_PARTY_SHARING', '1.0');

    logger.info('Consent management service initialized');
  }

  /**
   * Grant consent for a specific type
   */
  async grantConsent(
    request: ConsentRequest,
    auditContext?: AuditContext
  ): Promise<ConsentRecord> {
    try {
      const consentId = this.generateConsentId();
      const now = new Date();
      const expiresAt = new Date();
      expiresAt.setDate(now.getDate() + this.CONSENT_EXPIRY_DAYS);

      const consentRecord: ConsentRecord = {
        id: consentId,
        userId: request.userId,
        consentType: request.consentType,
        status: 'GRANTED',
        version: request.version,
        grantedAt: now,
        expiresAt,
        ipAddress: request.ipAddress,
        userAgent: request.userAgent,
        metadata: request.metadata
      };

      // Store consent record
      const userConsents = this.consents.get(request.userId) || [];
      
      // Withdraw any existing consent of the same type
      userConsents.forEach(consent => {
        if (consent.consentType === request.consentType && consent.status === 'GRANTED') {
          consent.status = 'WITHDRAWN';
          consent.withdrawnAt = now;
        }
      });

      userConsents.push(consentRecord);
      this.consents.set(request.userId, userConsents);

      // Log consent grant
      if (auditContext) {
        await auditLogService.logEvent(
          'USER_LOGIN', // Using closest available action
          'consent',
          auditContext,
          {
            consentId,
            consentType: request.consentType,
            version: request.version,
            action: 'grant'
          },
          true
        );
      }

      logger.info('Consent granted', {
        userId: request.userId,
        consentType: request.consentType,
        consentId,
        version: request.version
      });

      return consentRecord;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Failed to grant consent', {
        userId: request.userId,
        consentType: request.consentType,
        error: errorMessage
      });

      if (auditContext) {
        await auditLogService.logEvent(
          'SYSTEM_ERROR',
          'consent',
          auditContext,
          {
            consentType: request.consentType,
            action: 'grant',
            error: errorMessage
          },
          false,
          errorMessage
        );
      }

      throw new Error(`Failed to grant consent: ${errorMessage}`);
    }
  }

  /**
   * Withdraw consent for a specific type
   */
  async withdrawConsent(
    userId: string,
    consentType: ConsentType,
    auditContext?: AuditContext
  ): Promise<boolean> {
    try {
      const userConsents = this.consents.get(userId) || [];
      let consentWithdrawn = false;

      // Find and withdraw active consent
      userConsents.forEach(consent => {
        if (consent.consentType === consentType && consent.status === 'GRANTED') {
          consent.status = 'WITHDRAWN';
          consent.withdrawnAt = new Date();
          consentWithdrawn = true;
        }
      });

      if (consentWithdrawn) {
        // Log consent withdrawal
        if (auditContext) {
          await auditLogService.logEvent(
            'USER_LOGOUT', // Using closest available action
            'consent',
            auditContext,
            {
              consentType,
              action: 'withdraw'
            },
            true
          );
        }

        logger.info('Consent withdrawn', {
          userId,
          consentType
        });
      } else {
        logger.warn('No active consent found to withdraw', {
          userId,
          consentType
        });
      }

      return consentWithdrawn;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Failed to withdraw consent', {
        userId,
        consentType,
        error: errorMessage
      });

      if (auditContext) {
        await auditLogService.logEvent(
          'SYSTEM_ERROR',
          'consent',
          auditContext,
          {
            consentType,
            action: 'withdraw',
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
   * Check if user has valid consent for a specific type
   */
  hasValidConsent(userId: string, consentType: ConsentType): boolean {
    try {
      const userConsents = this.consents.get(userId) || [];
      const now = new Date();

      // Find the most recent consent of the specified type
      const relevantConsents = userConsents
        .filter(consent => consent.consentType === consentType)
        .sort((a, b) => b.grantedAt.getTime() - a.grantedAt.getTime());

      if (relevantConsents.length === 0) {
        return false;
      }

      const latestConsent = relevantConsents[0];

      // Check if consent is granted and not expired
      return (
        latestConsent.status === 'GRANTED' &&
        (!latestConsent.expiresAt || latestConsent.expiresAt > now)
      );

    } catch (error) {
      logger.error('Failed to check consent validity', {
        userId,
        consentType,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Get all consents for a user
   */
  getUserConsents(userId: string): ConsentRecord[] {
    return this.consents.get(userId) || [];
  }

  /**
   * Get current consent status for a specific type
   */
  getConsentStatus(userId: string, consentType: ConsentType): ConsentStatus | null {
    const userConsents = this.consents.get(userId) || [];
    const now = new Date();

    // Find the most recent consent of the specified type
    const relevantConsents = userConsents
      .filter(consent => consent.consentType === consentType)
      .sort((a, b) => b.grantedAt.getTime() - a.grantedAt.getTime());

    if (relevantConsents.length === 0) {
      return null;
    }

    const latestConsent = relevantConsents[0];

    // Check if consent has expired
    if (latestConsent.expiresAt && latestConsent.expiresAt <= now) {
      return 'EXPIRED';
    }

    return latestConsent.status;
  }

  /**
   * Check if consent is required for ID processing
   */
  isConsentRequiredForIDProcessing(userId: string): boolean {
    // Always require consent for ID processing
    return !this.hasValidConsent(userId, 'ID_PROCESSING');
  }

  /**
   * Get consent requirements for ID upload
   */
  getIDProcessingConsentRequirements(): {
    required: ConsentType[];
    optional: ConsentType[];
    descriptions: Record<ConsentType, string>;
  } {
    return {
      required: ['ID_PROCESSING', 'DATA_STORAGE', 'OCR_ANALYSIS'],
      optional: ['ANALYTICS'],
      descriptions: {
        ID_PROCESSING: 'Allow processing of your ID document to extract personal information',
        DATA_STORAGE: 'Store your ID image and extracted data securely in our system',
        OCR_ANALYSIS: 'Use optical character recognition to automatically read your ID',
        MARKETING: 'Send you promotional materials and library updates',
        ANALYTICS: 'Use your data for improving our services (anonymized)',
        THIRD_PARTY_SHARING: 'Share your data with trusted partners for enhanced services'
      }
    };
  }

  /**
   * Bulk grant consents for ID processing
   */
  async grantIDProcessingConsents(
    userId: string,
    ipAddress?: string,
    userAgent?: string,
    auditContext?: AuditContext
  ): Promise<ConsentRecord[]> {
    const requiredConsents: ConsentType[] = ['ID_PROCESSING', 'DATA_STORAGE', 'OCR_ANALYSIS'];
    const grantedConsents: ConsentRecord[] = [];

    for (const consentType of requiredConsents) {
      try {
        const consent = await this.grantConsent({
          userId,
          consentType,
          version: this.consentVersions.get(consentType) || '1.0',
          ipAddress,
          userAgent,
          metadata: {
            context: 'id_processing_flow',
            timestamp: new Date().toISOString()
          }
        }, auditContext);

        grantedConsents.push(consent);
      } catch (error) {
        logger.error('Failed to grant required consent', {
          userId,
          consentType,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        // Continue with other consents even if one fails
      }
    }

    logger.info('ID processing consents granted', {
      userId,
      grantedCount: grantedConsents.length,
      requiredCount: requiredConsents.length
    });

    return grantedConsents;
  }

  /**
   * Clean up expired consents
   */
  cleanupExpiredConsents(): number {
    const now = new Date();
    let cleanedCount = 0;

    for (const [userId, userConsents] of this.consents.entries()) {
      userConsents.forEach(consent => {
        if (
          consent.status === 'GRANTED' &&
          consent.expiresAt &&
          consent.expiresAt <= now
        ) {
          consent.status = 'EXPIRED';
          cleanedCount++;
        }
      });
    }

    if (cleanedCount > 0) {
      logger.info('Cleaned up expired consents', {
        cleanedCount
      });
    }

    return cleanedCount;
  }

  /**
   * Get consent statistics
   */
  getConsentStats(): {
    totalUsers: number;
    consentsByType: Record<ConsentType, { granted: number; withdrawn: number; expired: number }>;
    totalConsents: number;
  } {
    const stats = {
      totalUsers: this.consents.size,
      consentsByType: {} as Record<ConsentType, { granted: number; withdrawn: number; expired: number }>,
      totalConsents: 0
    };

    // Initialize consent type stats
    for (const consentType of this.consentVersions.keys()) {
      stats.consentsByType[consentType] = {
        granted: 0,
        withdrawn: 0,
        expired: 0
      };
    }

    // Count consents by type and status
    for (const userConsents of this.consents.values()) {
      stats.totalConsents += userConsents.length;
      
      userConsents.forEach(consent => {
        const typeStats = stats.consentsByType[consent.consentType];
        if (typeStats) {
          switch (consent.status) {
            case 'GRANTED':
              typeStats.granted++;
              break;
            case 'WITHDRAWN':
              typeStats.withdrawn++;
              break;
            case 'EXPIRED':
              typeStats.expired++;
              break;
          }
        }
      });
    }

    return stats;
  }

  /**
   * Generate unique consent ID
   */
  private generateConsentId(): string {
    return `consent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Update consent version for a type
   */
  updateConsentVersion(consentType: ConsentType, version: string): void {
    this.consentVersions.set(consentType, version);
    
    logger.info('Consent version updated', {
      consentType,
      version
    });
  }

  /**
   * Get current consent version
   */
  getCurrentVersion(consentType: ConsentType): string {
    return this.consentVersions.get(consentType) || '1.0';
  }
}

// Export singleton instance
export const consentManagementService = new ConsentManagementService();