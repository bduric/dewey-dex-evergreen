/**
 * Tests for Audit Log Service
 */

import { AuditLogService, AuditAction, AuditContext } from '../AuditLogService';

describe('AuditLogService', () => {
  let auditLogService: AuditLogService;
  let mockContext: AuditContext;

  beforeEach(() => {
    auditLogService = new AuditLogService();
    mockContext = {
      userId: 'user-123',
      sessionId: 'session-456',
      ipAddress: '192.168.1.1',
      userAgent: 'Mozilla/5.0 Test Browser',
      requestId: 'req-789'
    };
  });

  describe('logEvent', () => {
    it('should log an audit event successfully', async () => {
      const action: AuditAction = 'IMAGE_UPLOAD';
      const resource = 'id_image';
      const details = { filename: 'test.jpg', fileSize: 1024 };

      await auditLogService.logEvent(action, resource, mockContext, details, true);

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe(action);
      expect(logs[0].resource).toBe(resource);
      expect(logs[0].userId).toBe('user-123');
      expect(logs[0].success).toBe(true);
      expect(logs[0].details.filename).toBe('test.jpg');
    });

    it('should log failed events with error message', async () => {
      const action: AuditAction = 'IMAGE_UPLOAD';
      const resource = 'id_image';
      const errorMessage = 'File too large';

      await auditLogService.logEvent(action, resource, mockContext, {}, false, errorMessage);

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].success).toBe(false);
      expect(logs[0].errorMessage).toBe(errorMessage);
    });

    it('should sanitize sensitive details', async () => {
      const action: AuditAction = 'IMAGE_UPLOAD';
      const resource = 'id_image';
      const details = {
        filename: 'test.jpg',
        password: 'secret123',
        token: 'bearer-token',
        normalField: 'normal-value'
      };

      await auditLogService.logEvent(action, resource, mockContext, details, true);

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs[0].details.password).toBe('[REDACTED]');
      expect(logs[0].details.token).toBe('[REDACTED]');
      expect(logs[0].details.normalField).toBe('normal-value');
    });

    it('should truncate long strings in details', async () => {
      const action: AuditAction = 'IMAGE_UPLOAD';
      const resource = 'id_image';
      const longString = 'a'.repeat(1500);
      const details = { longField: longString };

      await auditLogService.logEvent(action, resource, mockContext, details, true);

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs[0].details.longField).toContain('...[TRUNCATED]');
      expect(logs[0].details.longField.length).toBeLessThan(longString.length);
    });
  });

  describe('logImageUpload', () => {
    it('should log image upload event', async () => {
      await auditLogService.logImageUpload(
        'user-123',
        'test.jpg',
        1024,
        mockContext,
        true
      );

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('IMAGE_UPLOAD');
      expect(logs[0].details.filename).toBe('test.jpg');
      expect(logs[0].details.fileSize).toBe(1024);
      expect(logs[0].details.encrypted).toBe(true);
    });
  });

  describe('logImageAccess', () => {
    it('should log image access event', async () => {
      await auditLogService.logImageAccess(
        'user-123',
        'image-456',
        'view',
        mockContext,
        true
      );

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('IMAGE_ACCESS');
      expect(logs[0].details.resourceId).toBe('image-456');
      expect(logs[0].details.accessType).toBe('view');
    });
  });

  describe('logImageDeletion', () => {
    it('should log image deletion event', async () => {
      await auditLogService.logImageDeletion(
        'user-123',
        'image-456',
        'user_request',
        mockContext,
        true
      );

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('IMAGE_DELETE');
      expect(logs[0].details.reason).toBe('user_request');
    });
  });

  describe('logEncryptionEvent', () => {
    it('should log encryption event', async () => {
      await auditLogService.logEncryptionEvent(
        'encrypt',
        'image-456',
        mockContext,
        true
      );

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('IMAGE_ENCRYPT');
      expect(logs[0].details.algorithm).toBe('AES-GCM');
    });

    it('should log decryption event', async () => {
      await auditLogService.logEncryptionEvent(
        'decrypt',
        'image-456',
        mockContext,
        true
      );

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('IMAGE_DECRYPT');
    });
  });

  describe('logOCRProcessing', () => {
    it('should log OCR processing event', async () => {
      await auditLogService.logOCRProcessing(
        'user-123',
        'image-456',
        1500,
        0.85,
        mockContext,
        true
      );

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('OCR_PROCESS');
      expect(logs[0].details.processingTime).toBe(1500);
      expect(logs[0].details.confidence).toBe(0.85);
    });
  });

  describe('logSecurityViolation', () => {
    it('should log security violation', async () => {
      await auditLogService.logSecurityViolation(
        'unauthorized_access',
        'id_image',
        mockContext,
        { attemptedResource: 'image-456' }
      );

      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('SECURITY_VIOLATION');
      expect(logs[0].success).toBe(false);
      expect(logs[0].severity).toBe('CRITICAL');
      expect(logs[0].details.violationType).toBe('unauthorized_access');
    });
  });

  describe('getUserAuditLogs', () => {
    beforeEach(async () => {
      // Add some test logs
      await auditLogService.logImageUpload('user-123', 'test1.jpg', 1024, mockContext);
      await auditLogService.logImageAccess('user-123', 'image-1', 'view', mockContext);
      await auditLogService.logImageUpload('user-456', 'test2.jpg', 2048, mockContext);
    });

    it('should return logs for specific user', async () => {
      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(2);
      expect(logs.every(log => log.userId === 'user-123')).toBe(true);
    });

    it('should filter by date range', async () => {
      const startDate = new Date();
      startDate.setHours(startDate.getHours() - 1);
      const endDate = new Date();

      const logs = await auditLogService.getUserAuditLogs('user-123', startDate, endDate);
      expect(logs).toHaveLength(2);
    });

    it('should filter by actions', async () => {
      const logs = await auditLogService.getUserAuditLogs('user-123', undefined, undefined, ['IMAGE_UPLOAD']);
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('IMAGE_UPLOAD');
    });

    it('should return logs in descending order by timestamp', async () => {
      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs).toHaveLength(2);
      expect(logs[0].timestamp.getTime()).toBeGreaterThanOrEqual(logs[1].timestamp.getTime());
    });
  });

  describe('getResourceAuditLogs', () => {
    beforeEach(async () => {
      await auditLogService.logImageUpload('user-123', 'test.jpg', 1024, mockContext);
      await auditLogService.logImageAccess('user-123', 'image-1', 'view', mockContext);
    });

    it('should return logs for specific resource', async () => {
      const logs = await auditLogService.getResourceAuditLogs('id_image');
      expect(logs).toHaveLength(2);
      expect(logs.every(log => log.resource === 'id_image')).toBe(true);
    });

    it('should filter by resource ID', async () => {
      const logs = await auditLogService.getResourceAuditLogs('id_image', 'image-1');
      expect(logs).toHaveLength(1);
      expect(logs[0].details.resourceId).toBe('image-1');
    });
  });

  describe('getSecurityViolations', () => {
    beforeEach(async () => {
      await auditLogService.logSecurityViolation('unauthorized_access', 'id_image', mockContext);
      await auditLogService.logImageUpload('user-123', 'test.jpg', 1024, mockContext, false, 'Upload failed');
    });

    it('should return security violations and failed events', async () => {
      const violations = await auditLogService.getSecurityViolations();
      expect(violations).toHaveLength(2);
      expect(violations.some(v => v.action === 'SECURITY_VIOLATION')).toBe(true);
      expect(violations.some(v => !v.success)).toBe(true);
    });

    it('should filter by severity', async () => {
      const criticalViolations = await auditLogService.getSecurityViolations(undefined, undefined, 'CRITICAL');
      expect(criticalViolations).toHaveLength(1);
      expect(criticalViolations[0].severity).toBe('CRITICAL');
    });
  });

  describe('getAuditStats', () => {
    beforeEach(async () => {
      await auditLogService.logImageUpload('user-123', 'test1.jpg', 1024, mockContext, true);
      await auditLogService.logImageUpload('user-123', 'test2.jpg', 1024, mockContext, false, 'Failed');
      await auditLogService.logSecurityViolation('unauthorized_access', 'id_image', mockContext);
    });

    it('should return correct statistics', async () => {
      const stats = await auditLogService.getAuditStats();
      
      expect(stats.totalEvents).toBe(3);
      expect(stats.successfulEvents).toBe(1);
      expect(stats.failedEvents).toBe(2);
      expect(stats.securityViolations).toBe(1);
      expect(stats.actionBreakdown['IMAGE_UPLOAD']).toBe(2);
      expect(stats.actionBreakdown['SECURITY_VIOLATION']).toBe(1);
      expect(stats.severityBreakdown['CRITICAL']).toBe(1);
      expect(stats.severityBreakdown['MEDIUM']).toBe(1);
    });
  });

  describe('cleanupOldLogs', () => {
    it('should remove old logs beyond retention period', async () => {
      // Add a log
      await auditLogService.logImageUpload('user-123', 'test.jpg', 1024, mockContext);
      
      // Mock old timestamp
      const logs = await auditLogService.getUserAuditLogs('user-123');
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 100); // 100 days ago
      logs[0].timestamp = oldDate;

      const deletedCount = await auditLogService.cleanupOldLogs();
      expect(deletedCount).toBeGreaterThan(0);
    });
  });

  describe('severity determination', () => {
    it('should assign CRITICAL severity to security violations', async () => {
      await auditLogService.logSecurityViolation('test', 'resource', mockContext);
      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs[0].severity).toBe('CRITICAL');
    });

    it('should assign HIGH severity to failed access attempts', async () => {
      await auditLogService.logImageAccess('user-123', 'image-1', 'view', mockContext, false);
      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs[0].severity).toBe('HIGH');
    });

    it('should assign MEDIUM severity to successful deletions', async () => {
      await auditLogService.logImageDeletion('user-123', 'image-1', 'user_request', mockContext, true);
      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs[0].severity).toBe('MEDIUM');
    });

    it('should assign LOW severity to successful access', async () => {
      await auditLogService.logImageAccess('user-123', 'image-1', 'view', mockContext, true);
      const logs = await auditLogService.getUserAuditLogs('user-123');
      expect(logs[0].severity).toBe('LOW');
    });
  });
});