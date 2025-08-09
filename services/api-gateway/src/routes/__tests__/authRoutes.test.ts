import request from 'supertest';
import express from 'express';
import authRoutes from '../authRoutes';
import path from 'path';
import fs from 'fs';

// Mock the ServiceContainer
jest.mock('../../services/ServiceContainer');

const app = express();
app.use(express.json());
app.use('/auth', authRoutes);

describe('Auth Routes - ID Upload', () => {
  describe('POST /auth/upload-id', () => {
    it('should return error when no file is provided', async () => {
      const response = await request(app)
        .post('/auth/upload-id')
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('No ID image file provided');
    });

    it('should accept valid image file upload', async () => {
      // Create a small test image buffer
      const testImageBuffer = Buffer.from('fake-image-data');
      
      // Mock the ID processing service
      const mockProcessIDImage = jest.fn().mockResolvedValue({
        imageId: 'test-image-id',
        extractedData: {
          documentType: 'DRIVERS_LICENSE',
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
        processingTimeMs: 1000
      });

      // Mock ServiceContainer
      const { ServiceContainer } = require('../../services/ServiceContainer');
      ServiceContainer.getInstance.mockReturnValue({
        getIDProcessingService: () => ({
          processIDImage: mockProcessIDImage
        })
      });

      const response = await request(app)
        .post('/auth/upload-id')
        .attach('idImage', testImageBuffer, 'test-id.jpg')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('imageId');
      expect(response.body.data).toHaveProperty('extractedData');
      expect(response.body.data).toHaveProperty('processingTime');
    });

    it('should return error for invalid file type', async () => {
      const testBuffer = Buffer.from('not-an-image');
      
      const response = await request(app)
        .post('/auth/upload-id')
        .attach('idImage', testBuffer, 'test.txt')
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('INVALID_FILE_TYPE');
    });

    it('should handle processing errors gracefully', async () => {
      const testImageBuffer = Buffer.from('fake-image-data');
      
      // Mock processing service to throw error
      const mockProcessIDImage = jest.fn().mockRejectedValue(new Error('OCR service unavailable'));

      const { ServiceContainer } = require('../../services/ServiceContainer');
      ServiceContainer.getInstance.mockReturnValue({
        getIDProcessingService: () => ({
          processIDImage: mockProcessIDImage
        })
      });

      const response = await request(app)
        .post('/auth/upload-id')
        .attach('idImage', testImageBuffer, 'test-id.jpg')
        .expect(500);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /auth/upload-id/queue-status', () => {
    it('should return queue status', async () => {
      // Mock the ID processing service with queue stats
      const { ServiceContainer } = require('../../services/ServiceContainer');
      ServiceContainer.getInstance.mockReturnValue({
        getIDProcessingService: () => ({
          getQueueStats: () => ({
            queueLength: 2,
            currentlyProcessing: 1,
            maxConcurrentProcessing: 3
          })
        })
      });

      const response = await request(app)
        .get('/auth/upload-id/queue-status')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('queueLength');
      expect(response.body.data).toHaveProperty('currentlyProcessing');
      expect(response.body.data).toHaveProperty('maxConcurrentProcessing');
      expect(response.body.data).toHaveProperty('timestamp');
    });

    it('should handle service without queue stats gracefully', async () => {
      // Mock the ID processing service without queue stats
      const { ServiceContainer } = require('../../services/ServiceContainer');
      ServiceContainer.getInstance.mockReturnValue({
        getIDProcessingService: () => ({
          processIDImage: jest.fn()
        })
      });

      const response = await request(app)
        .get('/auth/upload-id/queue-status')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('note');
      expect(response.body.data.note).toContain('Queue not available');
    });
  });
});