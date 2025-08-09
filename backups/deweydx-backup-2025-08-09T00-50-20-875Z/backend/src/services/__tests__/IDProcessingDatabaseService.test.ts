import { IDProcessingDatabaseService } from '../IDProcessingDatabaseService';
import { ExtractedIDData } from '../../shared/src/types/idProcessing';
import { Pool } from 'pg';

// Mock pg Pool
jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation(() => ({
    query: jest.fn(),
    end: jest.fn()
  }))
}));

describe('IDProcessingDatabaseService', () => {
  let service: IDProcessingDatabaseService;
  let mockPool: jest.Mocked<Pool>;

  const mockExtractedData: ExtractedIDData = {
    documentType: 'DRIVERS_LICENSE',
    firstName: 'John',
    lastName: 'Doe',
    fullName: 'John Doe',
    address: '123 Main St',
    city: 'Anytown',
    state: 'CA',
    zipCode: '12345',
    dateOfBirth: '1990-01-01',
    imageUrl: 'https://storage.example.com/image.jpg',
    ocrConfidence: 0.95
  };

  beforeEach(() => {
    mockPool = new Pool() as jest.Mocked<Pool>;
    service = new IDProcessingDatabaseService(mockPool);
    jest.clearAllMocks();
  });

  describe('createProcessingLog', () => {
    it('creates processing log successfully', async () => {
      const userId = 'user-123';
      const imageUrl = 'https://storage.example.com/image.jpg';
      const mockLogId = 'log-123';

      mockPool.query.mockResolvedValue({
        rows: [{ id: mockLogId }],
        command: 'INSERT',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      const result = await service.createProcessingLog(userId, imageUrl);

      expect(result).toBe(mockLogId);
      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO id_processing_logs'),
        [userId, imageUrl]
      );
    });

    it('handles database errors during creation', async () => {
      const userId = 'user-123';
      const imageUrl = 'https://storage.example.com/image.jpg';
      const dbError = new Error('Database connection failed');

      mockPool.query.mockRejectedValue(dbError);

      await expect(service.createProcessingLog(userId, imageUrl))
        .rejects.toThrow('Database connection failed');
    });
  });

  describe('updateProcessingLog', () => {
    it('updates processing log with success data', async () => {
      const logId = 'log-123';
      const updateData = {
        status: 'COMPLETED' as const,
        extractedData: mockExtractedData,
        confidenceScore: 0.95,
        ocrRawText: 'CALIFORNIA DRIVER LICENSE...',
        processingTimeMs: 1500
      };

      mockPool.query.mockResolvedValue({
        rows: [{ id: logId }],
        command: 'UPDATE',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      await service.updateProcessingLog(logId, updateData);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE id_processing_logs SET'),
        [
          updateData.status,
          JSON.stringify(updateData.extractedData),
          updateData.confidenceScore,
          updateData.ocrRawText,
          updateData.processingTimeMs,
          null, // error_message
          logId
        ]
      );
    });

    it('updates processing log with error data', async () => {
      const logId = 'log-123';
      const updateData = {
        status: 'FAILED' as const,
        errorMessage: 'OCR service unavailable',
        processingTimeMs: 500
      };

      mockPool.query.mockResolvedValue({
        rows: [{ id: logId }],
        command: 'UPDATE',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      await service.updateProcessingLog(logId, updateData);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE id_processing_logs SET'),
        [
          updateData.status,
          null, // extracted_data
          null, // confidence_score
          null, // ocr_raw_text
          updateData.processingTimeMs,
          updateData.errorMessage,
          logId
        ]
      );
    });

    it('throws error when log not found', async () => {
      const logId = 'nonexistent-log';
      const updateData = {
        status: 'COMPLETED' as const,
        processingTimeMs: 1000
      };

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'UPDATE',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      await expect(service.updateProcessingLog(logId, updateData))
        .rejects.toThrow('Processing log not found');
    });
  });

  describe('getProcessingHistory', () => {
    it('retrieves processing history for user', async () => {
      const userId = 'user-123';
      const mockHistory = [
        {
          id: 'log-1',
          user_id: userId,
          image_url: 'https://storage.example.com/image1.jpg',
          status: 'COMPLETED',
          confidence_score: 0.95,
          processing_time_ms: 1500,
          created_at: new Date('2023-01-01'),
          updated_at: new Date('2023-01-01')
        },
        {
          id: 'log-2',
          user_id: userId,
          image_url: 'https://storage.example.com/image2.jpg',
          status: 'FAILED',
          error_message: 'Poor image quality',
          processing_time_ms: 800,
          created_at: new Date('2023-01-02'),
          updated_at: new Date('2023-01-02')
        }
      ];

      mockPool.query.mockResolvedValue({
        rows: mockHistory,
        command: 'SELECT',
        rowCount: 2,
        oid: 0,
        fields: []
      });

      const result = await service.getProcessingHistory(userId);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('log-1');
      expect(result[0].status).toBe('COMPLETED');
      expect(result[1].id).toBe('log-2');
      expect(result[1].status).toBe('FAILED');

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM id_processing_logs WHERE user_id = $1'),
        [userId]
      );
    });

    it('returns empty array when no history exists', async () => {
      const userId = 'user-123';

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'SELECT',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      const result = await service.getProcessingHistory(userId);

      expect(result).toEqual([]);
    });

    it('applies limit and offset for pagination', async () => {
      const userId = 'user-123';
      const limit = 10;
      const offset = 20;

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'SELECT',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      await service.getProcessingHistory(userId, limit, offset);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('LIMIT $2 OFFSET $3'),
        [userId, limit, offset]
      );
    });
  });

  describe('getProcessingLogById', () => {
    it('retrieves processing log by ID', async () => {
      const logId = 'log-123';
      const mockLog = {
        id: logId,
        user_id: 'user-123',
        image_url: 'https://storage.example.com/image.jpg',
        status: 'COMPLETED',
        extracted_data: mockExtractedData,
        confidence_score: 0.95,
        ocr_raw_text: 'CALIFORNIA DRIVER LICENSE...',
        processing_time_ms: 1500,
        created_at: new Date(),
        updated_at: new Date()
      };

      mockPool.query.mockResolvedValue({
        rows: [mockLog],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      const result = await service.getProcessingLogById(logId);

      expect(result).toEqual(mockLog);
      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM id_processing_logs WHERE id = $1'),
        [logId]
      );
    });

    it('returns null when log not found', async () => {
      const logId = 'nonexistent-log';

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'SELECT',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      const result = await service.getProcessingLogById(logId);

      expect(result).toBeNull();
    });
  });

  describe('deleteProcessingLog', () => {
    it('deletes processing log successfully', async () => {
      const logId = 'log-123';

      mockPool.query.mockResolvedValue({
        rows: [{ id: logId }],
        command: 'DELETE',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      await service.deleteProcessingLog(logId);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM id_processing_logs WHERE id = $1'),
        [logId]
      );
    });

    it('throws error when log not found', async () => {
      const logId = 'nonexistent-log';

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'DELETE',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      await expect(service.deleteProcessingLog(logId))
        .rejects.toThrow('Processing log not found');
    });
  });

  describe('getProcessingStats', () => {
    it('retrieves processing statistics', async () => {
      const mockStats = {
        total_processed: 100,
        successful_processed: 85,
        failed_processed: 15,
        average_processing_time: 1200,
        average_confidence: 0.87
      };

      mockPool.query.mockResolvedValue({
        rows: [mockStats],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      const result = await service.getProcessingStats();

      expect(result).toEqual({
        totalProcessed: 100,
        successfulProcessed: 85,
        failedProcessed: 15,
        averageProcessingTime: 1200,
        averageConfidence: 0.87
      });

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('COUNT(*) as total_processed')
      );
    });

    it('handles empty statistics', async () => {
      const mockStats = {
        total_processed: 0,
        successful_processed: 0,
        failed_processed: 0,
        average_processing_time: null,
        average_confidence: null
      };

      mockPool.query.mockResolvedValue({
        rows: [mockStats],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      const result = await service.getProcessingStats();

      expect(result).toEqual({
        totalProcessed: 0,
        successfulProcessed: 0,
        failedProcessed: 0,
        averageProcessingTime: 0,
        averageConfidence: 0
      });
    });
  });
});