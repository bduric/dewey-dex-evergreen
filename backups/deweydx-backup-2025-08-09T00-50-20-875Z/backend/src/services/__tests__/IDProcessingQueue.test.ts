import { IDProcessingQueue } from '../IDProcessingQueue';
import { IDProcessingRequest } from '@shared/types/idProcessing';

// Mock the IDProcessingService
jest.mock('../IDProcessingService');

describe('IDProcessingQueue', () => {
  let queue: IDProcessingQueue;
  let mockRequest: IDProcessingRequest;

  beforeEach(() => {
    queue = new IDProcessingQueue();
    mockRequest = {
      imageBuffer: Buffer.from('test-image-data'),
      fileName: 'test-id.jpg',
      mimeType: 'image/jpeg',
      userId: 'test-user-id'
    };
  });

  afterEach(() => {
    queue.clearQueue();
  });

  describe('enqueue', () => {
    it('should add item to queue and return processing result', async () => {
      // Mock the processing service to return a successful result
      const mockResult = {
        imageId: 'test-image-id',
        imageUrl: 'test-url',
        extractedData: {
          documentType: 'DRIVERS_LICENSE' as const,
          firstName: 'John',
          lastName: 'Doe',
          fullName: 'John Doe',
          address: '123 Main St',
          city: 'Anytown',
          state: 'CA',
          zipCode: '12345',
          dateOfBirth: '1990-01-01',
          imageUrl: 'test-url',
          ocrConfidence: 0.95
        },
        ocrRawText: 'John Doe 123 Main St',
        confidence: 0.95,
        processingTimeMs: 1000
      };

      // Mock the IDProcessingService
      const { IDProcessingService } = require('../IDProcessingService');
      IDProcessingService.prototype.processIDImage = jest.fn().mockResolvedValue(mockResult);

      const result = await queue.enqueue(mockRequest);

      expect(result).toEqual(mockResult);
      expect(IDProcessingService.prototype.processIDImage).toHaveBeenCalledWith(mockRequest);
    });

    it('should handle processing errors and retry', async () => {
      const mockError = new Error('OCR service unavailable');
      
      // Mock the processing service to fail first time, succeed second time
      const { IDProcessingService } = require('../IDProcessingService');
      IDProcessingService.prototype.processIDImage = jest.fn()
        .mockRejectedValueOnce(mockError)
        .mockResolvedValueOnce({
          imageId: 'test-image-id',
          imageUrl: 'test-url',
          extractedData: {
            documentType: 'DRIVERS_LICENSE' as const,
            firstName: 'John',
            lastName: 'Doe',
            fullName: 'John Doe',
            address: '123 Main St',
            city: 'Anytown',
            state: 'CA',
            zipCode: '12345',
            dateOfBirth: '1990-01-01',
            imageUrl: 'test-url',
            ocrConfidence: 0.95
          },
          ocrRawText: 'John Doe 123 Main St',
          confidence: 0.95,
          processingTimeMs: 1000
        });

      const result = await queue.enqueue(mockRequest);

      expect(result).toBeDefined();
      expect(IDProcessingService.prototype.processIDImage).toHaveBeenCalledTimes(2);
    }, 10000); // Increase timeout for retry logic

    it('should reject after max retries exceeded', async () => {
      const mockError = new Error('Persistent OCR failure');
      
      // Mock the processing service to always fail
      const { IDProcessingService } = require('../IDProcessingService');
      IDProcessingService.prototype.processIDImage = jest.fn().mockRejectedValue(mockError);

      await expect(queue.enqueue(mockRequest)).rejects.toThrow('Persistent OCR failure');
    }, 15000); // Increase timeout for multiple retries
  });

  describe('getQueueStats', () => {
    it('should return current queue statistics', () => {
      const stats = queue.getQueueStats();

      expect(stats).toHaveProperty('queueLength');
      expect(stats).toHaveProperty('currentlyProcessing');
      expect(stats).toHaveProperty('maxConcurrentProcessing');
      expect(typeof stats.queueLength).toBe('number');
      expect(typeof stats.currentlyProcessing).toBe('number');
      expect(typeof stats.maxConcurrentProcessing).toBe('number');
    });
  });

  describe('updateConfig', () => {
    it('should update queue configuration', () => {
      const newConfig = {
        maxConcurrentProcessing: 5,
        maxRetries: 5,
        retryDelayMs: 2000
      };

      queue.updateConfig(newConfig);

      const stats = queue.getQueueStats();
      expect(stats.maxConcurrentProcessing).toBe(5);
    });
  });

  describe('clearQueue', () => {
    it('should clear all pending items in queue', () => {
      queue.clearQueue();
      
      const stats = queue.getQueueStats();
      expect(stats.queueLength).toBe(0);
    });
  });
});