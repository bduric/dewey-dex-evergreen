import request from 'supertest';
import { Express } from 'express';
import path from 'path';
import fs from 'fs';
import { Pool } from 'pg';
import { ExtractedIDData } from '../../shared/src/types/idProcessing';

// Mock dependencies
jest.mock('../../services/OCRService');
jest.mock('../../services/ImageStorageService');

describe('ID Verification Upload Integration Tests', () => {
  let app: Express;
  let pool: Pool;
  let authToken: string;
  let userId: string;

  // Mock image file for testing
  const mockImagePath = path.join(__dirname, '../fixtures/test-id.jpg');
  const mockImageBuffer = Buffer.from('mock-image-data');

  beforeAll(async () => {
    // Create test image file
    if (!fs.existsSync(path.dirname(mockImagePath))) {
      fs.mkdirSync(path.dirname(mockImagePath), { recursive: true });
    }
    fs.writeFileSync(mockImagePath, mockImageBuffer);

    // Initialize test database and app
    // This would typically be done through a test setup
    // app = await createTestApp();
    // pool = getTestPool();
  });

  afterAll(async () => {
    // Cleanup test image
    if (fs.existsSync(mockImagePath)) {
      fs.unlinkSync(mockImagePath);
    }

    // Close database connections
    if (pool) {
      await pool.end();
    }
  });

  beforeEach(async () => {
    // Create test user and get auth token
    const registerResponse = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test@example.com',
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User'
      });

    userId = registerResponse.body.data.user.id;
    authToken = registerResponse.body.data.token;

    // Clear any existing ID data
    await pool.query('UPDATE users SET id_document_type = NULL, id_image_url = NULL WHERE id = $1', [userId]);
    await pool.query('DELETE FROM id_processing_logs WHERE user_id = $1', [userId]);
  });

  afterEach(async () => {
    // Cleanup test data
    await pool.query('DELETE FROM users WHERE email = $1', ['test@example.com']);
    await pool.query('DELETE FROM id_processing_logs WHERE user_id = $1', [userId]);
  });

  describe('POST /api/auth/upload-id', () => {
    it('should successfully upload and process ID image', async () => {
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

      // Mock OCR service response
      const { OCRService } = require('../../services/OCRService');
      OCRService.prototype.processImage = jest.fn().mockResolvedValue({
        extractedText: 'CALIFORNIA DRIVER LICENSE\nJOHN DOE\n123 MAIN ST\nANYTOWN CA 12345\nDOB 01/01/1990',
        parsedData: mockExtractedData,
        confidence: 0.95,
        boundingBoxes: []
      });

      // Mock image storage service
      const { ImageStorageService } = require('../../services/ImageStorageService');
      ImageStorageService.prototype.uploadImage = jest.fn().mockResolvedValue('https://storage.example.com/image.jpg');

      const response = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', mockImagePath)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.extractedData).toEqual(mockExtractedData);
      expect(response.body.data.imageId).toBeDefined();
      expect(response.body.data.processingTime).toBeGreaterThan(0);

      // Verify database updates
      const userResult = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
      const user = userResult.rows[0];
      
      expect(user.id_document_type).toBe('DRIVERS_LICENSE');
      expect(user.id_first_name).toBe('John');
      expect(user.id_last_name).toBe('Doe');
      expect(user.id_image_url).toBe('https://storage.example.com/image.jpg');

      // Verify processing log
      const logResult = await pool.query('SELECT * FROM id_processing_logs WHERE user_id = $1', [userId]);
      expect(logResult.rows).toHaveLength(1);
      expect(logResult.rows[0].status).toBe('COMPLETED');
    });

    it('should handle OCR processing failures gracefully', async () => {
      // Mock OCR service to fail
      const { OCRService } = require('../../services/OCRService');
      OCRService.prototype.processImage = jest.fn().mockRejectedValue(new Error('OCR service unavailable'));

      // Mock image storage service
      const { ImageStorageService } = require('../../services/ImageStorageService');
      ImageStorageService.prototype.uploadImage = jest.fn().mockResolvedValue('https://storage.example.com/image.jpg');

      const response = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', mockImagePath)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('OCR service unavailable');

      // Verify processing log shows failure
      const logResult = await pool.query('SELECT * FROM id_processing_logs WHERE user_id = $1', [userId]);
      expect(logResult.rows).toHaveLength(1);
      expect(logResult.rows[0].status).toBe('FAILED');
      expect(logResult.rows[0].error_message).toBe('OCR service unavailable');
    });

    it('should reject invalid file formats', async () => {
      // Create a text file instead of image
      const textFilePath = path.join(__dirname, '../fixtures/test.txt');
      fs.writeFileSync(textFilePath, 'This is not an image');

      const response = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', textFilePath)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Please upload a valid image file');

      // Cleanup
      fs.unlinkSync(textFilePath);
    });

    it('should reject files that are too large', async () => {
      // Create a large file (>10MB)
      const largeFilePath = path.join(__dirname, '../fixtures/large-image.jpg');
      const largeBuffer = Buffer.alloc(11 * 1024 * 1024); // 11MB
      fs.writeFileSync(largeFilePath, largeBuffer);

      const response = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', largeFilePath)
        .expect(413);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('File size must be less than 10MB');

      // Cleanup
      fs.unlinkSync(largeFilePath);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/api/auth/upload-id')
        .attach('file', mockImagePath)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Authentication required');
    });

    it('should handle concurrent uploads from same user', async () => {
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

      // Mock services
      const { OCRService } = require('../../services/OCRService');
      const { ImageStorageService } = require('../../services/ImageStorageService');
      
      OCRService.prototype.processImage = jest.fn().mockResolvedValue({
        extractedText: 'CALIFORNIA DRIVER LICENSE\nJOHN DOE',
        parsedData: mockExtractedData,
        confidence: 0.95,
        boundingBoxes: []
      });
      
      ImageStorageService.prototype.uploadImage = jest.fn().mockResolvedValue('https://storage.example.com/image.jpg');

      // Make concurrent requests
      const promises = [
        request(app)
          .post('/api/auth/upload-id')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', mockImagePath),
        request(app)
          .post('/api/auth/upload-id')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', mockImagePath)
      ];

      const responses = await Promise.all(promises);

      // Both should succeed (or one should fail with appropriate error)
      const successfulResponses = responses.filter(r => r.status === 200);
      expect(successfulResponses.length).toBeGreaterThanOrEqual(1);

      // Verify processing logs
      const logResult = await pool.query('SELECT * FROM id_processing_logs WHERE user_id = $1', [userId]);
      expect(logResult.rows.length).toBeGreaterThanOrEqual(1);
    });

    it('should handle network timeouts gracefully', async () => {
      // Mock OCR service to timeout
      const { OCRService } = require('../../services/OCRService');
      OCRService.prototype.processImage = jest.fn().mockImplementation(() => {
        return new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Request timeout')), 100);
        });
      });

      // Mock image storage service
      const { ImageStorageService } = require('../../services/ImageStorageService');
      ImageStorageService.prototype.uploadImage = jest.fn().mockResolvedValue('https://storage.example.com/image.jpg');

      const response = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', mockImagePath)
        .timeout(5000)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Request timeout');
    });
  });

  describe('GET /api/auth/id-processing-history', () => {
    beforeEach(async () => {
      // Create some test processing logs
      await pool.query(`
        INSERT INTO id_processing_logs (user_id, image_url, status, confidence_score, processing_time_ms, created_at)
        VALUES 
          ($1, 'https://storage.example.com/image1.jpg', 'COMPLETED', 0.95, 1500, NOW() - INTERVAL '1 day'),
          ($1, 'https://storage.example.com/image2.jpg', 'FAILED', NULL, 800, NOW() - INTERVAL '2 days')
      `, [userId]);
    });

    it('should return processing history for authenticated user', async () => {
      const response = await request(app)
        .get('/api/auth/id-processing-history')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0].status).toBe('COMPLETED');
      expect(response.body.data[1].status).toBe('FAILED');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/api/auth/id-processing-history')
        .expect(401);

      expect(response.body.success).toBe(false);
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/auth/id-processing-history?limit=1&offset=0')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });
  });

  describe('Complete Registration Flow with ID Upload', () => {
    it('should complete full registration flow with ID verification', async () => {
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

      // Mock services
      const { OCRService } = require('../../services/OCRService');
      const { ImageStorageService } = require('../../services/ImageStorageService');
      
      OCRService.prototype.processImage = jest.fn().mockResolvedValue({
        extractedText: 'CALIFORNIA DRIVER LICENSE\nJOHN DOE\n123 MAIN ST',
        parsedData: mockExtractedData,
        confidence: 0.95,
        boundingBoxes: []
      });
      
      ImageStorageService.prototype.uploadImage = jest.fn().mockResolvedValue('https://storage.example.com/image.jpg');

      // Step 1: Upload ID
      const uploadResponse = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', mockImagePath)
        .expect(200);

      expect(uploadResponse.body.success).toBe(true);
      const extractedData = uploadResponse.body.data.extractedData;

      // Step 2: Complete registration with extracted data
      const registrationData = {
        firstName: extractedData.firstName,
        lastName: extractedData.lastName,
        address: extractedData.address,
        city: extractedData.city,
        state: extractedData.state,
        zipCode: extractedData.zipCode,
        dateOfBirth: extractedData.dateOfBirth,
        // User can override any field
        email: 'john.doe@example.com',
        phone: '555-123-4567'
      };

      const completeResponse = await request(app)
        .put('/api/auth/complete-registration')
        .set('Authorization', `Bearer ${authToken}`)
        .send(registrationData)
        .expect(200);

      expect(completeResponse.body.success).toBe(true);

      // Verify final user data
      const userResult = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
      const user = userResult.rows[0];
      
      expect(user.first_name).toBe('John');
      expect(user.last_name).toBe('Doe');
      expect(user.email).toBe('john.doe@example.com');
      expect(user.id_document_type).toBe('DRIVERS_LICENSE');
    });
  });

  describe('Error Recovery Scenarios', () => {
    it('should allow retry after OCR failure', async () => {
      // First attempt fails
      const { OCRService } = require('../../services/OCRService');
      const { ImageStorageService } = require('../../services/ImageStorageService');
      
      OCRService.prototype.processImage = jest.fn().mockRejectedValueOnce(new Error('OCR failed'));
      ImageStorageService.prototype.uploadImage = jest.fn().mockResolvedValue('https://storage.example.com/image.jpg');

      const failResponse = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', mockImagePath)
        .expect(500);

      expect(failResponse.body.success).toBe(false);

      // Second attempt succeeds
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

      OCRService.prototype.processImage = jest.fn().mockResolvedValue({
        extractedText: 'CALIFORNIA DRIVER LICENSE\nJOHN DOE',
        parsedData: mockExtractedData,
        confidence: 0.95,
        boundingBoxes: []
      });

      const successResponse = await request(app)
        .post('/api/auth/upload-id')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', mockImagePath)
        .expect(200);

      expect(successResponse.body.success).toBe(true);

      // Verify both attempts are logged
      const logResult = await pool.query('SELECT * FROM id_processing_logs WHERE user_id = $1 ORDER BY created_at', [userId]);
      expect(logResult.rows).toHaveLength(2);
      expect(logResult.rows[0].status).toBe('FAILED');
      expect(logResult.rows[1].status).toBe('COMPLETED');
    });
  });
});