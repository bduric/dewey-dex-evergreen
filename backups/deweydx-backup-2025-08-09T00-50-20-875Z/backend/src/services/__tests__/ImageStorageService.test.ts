/**
 * Unit tests for Image Storage Service
 */

import { ImageStorageService } from '../ImageStorageService';
import { ImageProcessingService } from '../ImageProcessingService';
import { UserDatabaseService } from '../UserDatabaseService';
import sharp from 'sharp';

// Mock dependencies
jest.mock('../ImageProcessingService');
jest.mock('../UserDatabaseService');
jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }
}));

describe('ImageStorageService', () => {
  let imageStorageService: ImageStorageService;
  let mockImageProcessor: jest.Mocked<ImageProcessingService>;
  let mockUserDatabase: jest.Mocked<UserDatabaseService>;
  let testImageBuffer: Buffer;

  beforeAll(async () => {
    // Create a test image buffer
    testImageBuffer = await sharp({
      create: {
        width: 1000,
        height: 600,
        channels: 3,
        background: { r: 255, g: 255, b: 255 }
      }
    })
    .png()
    .toBuffer();
  });

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();

    // Create service instance
    imageStorageService = new ImageStorageService();

    // Get mocked instances
    mockImageProcessor = (imageStorageService as any).imageProcessor;
    mockUserDatabase = (imageStorageService as any).userDatabase;
  });

  describe('storeUserIdImage', () => {
    const userId = 'user_123';
    const filename = 'id_document.jpg';
    const mimeType = 'image/jpeg';

    beforeEach(() => {
      // Setup default mocks
      mockImageProcessor.validateImage.mockResolvedValue({
        isValid: true,
        fileSize: testImageBuffer.length,
        fileType: mimeType
      });

      mockImageProcessor.assessImageQuality.mockResolvedValue({
        isAcceptable: true,
        issues: [],
        confidence: 0.9
      });

      mockImageProcessor.processImage.mockResolvedValue({
        buffer: testImageBuffer,
        format: 'jpeg',
        width: 1000,
        height: 600,
        size: testImageBuffer.length,
        mimeType: 'image/jpeg'
      });

      mockImageProcessor.createThumbnail.mockResolvedValue(
        Buffer.from('thumbnail')
      );

      mockUserDatabase.storeUserIdImage.mockResolvedValue(true);
    });

    it('should successfully store user ID image', async () => {
      const result = await imageStorageService.storeUserIdImage(
        userId,
        testImageBuffer,
        filename,
        mimeType
      );

      expect(result.imageId).toBe(userId);
      expect(result.processedImage).toBeDefined();
      expect(result.qualityAssessment).toBeDefined();
      expect(result.thumbnailBuffer).toBeDefined();

      expect(mockImageProcessor.validateImage).toHaveBeenCalledWith(
        testImageBuffer,
        filename,
        mimeType
      );
      expect(mockImageProcessor.assessImageQuality).toHaveBeenCalledWith(testImageBuffer);
      expect(mockImageProcessor.processImage).toHaveBeenCalled();
      expect(mockImageProcessor.createThumbnail).toHaveBeenCalled();
      expect(mockUserDatabase.storeUserIdImage).toHaveBeenCalledWith(
        userId,
        testImageBuffer,
        'image/jpeg',
        filename
      );
    });

    it('should handle validation failures', async () => {
      mockImageProcessor.validateImage.mockResolvedValue({
        isValid: false,
        error: 'Invalid image format',
        fileSize: testImageBuffer.length,
        fileType: mimeType
      });

      await expect(
        imageStorageService.storeUserIdImage(userId, testImageBuffer, filename, mimeType)
      ).rejects.toThrow('Image validation failed: Invalid image format');
    });

    it('should handle database storage failures', async () => {
      mockUserDatabase.storeUserIdImage.mockResolvedValue(false);

      await expect(
        imageStorageService.storeUserIdImage(userId, testImageBuffer, filename, mimeType)
      ).rejects.toThrow('Failed to store image in database');
    });

    it('should skip thumbnail generation when disabled', async () => {
      await imageStorageService.storeUserIdImage(
        userId,
        testImageBuffer,
        filename,
        mimeType,
        { generateThumbnail: false }
      );

      expect(mockImageProcessor.createThumbnail).not.toHaveBeenCalled();
    });

    it('should skip quality validation when disabled', async () => {
      await imageStorageService.storeUserIdImage(
        userId,
        testImageBuffer,
        filename,
        mimeType,
        { validateQuality: false }
      );

      expect(mockImageProcessor.assessImageQuality).not.toHaveBeenCalled();
    });

    it('should optimize for OCR when requested', async () => {
      mockImageProcessor.optimizeForOCR.mockResolvedValue(testImageBuffer);

      await imageStorageService.storeUserIdImage(
        userId,
        testImageBuffer,
        filename,
        mimeType,
        { optimizeForOCR: true }
      );

      expect(mockImageProcessor.optimizeForOCR).toHaveBeenCalledWith(testImageBuffer);
    });

    it('should use custom processing options', async () => {
      const customOptions = {
        processingOptions: {
          maxWidth: 1024,
          maxHeight: 768,
          quality: 90,
          format: 'png' as const
        }
      };

      await imageStorageService.storeUserIdImage(
        userId,
        testImageBuffer,
        filename,
        mimeType,
        customOptions
      );

      expect(mockImageProcessor.processImage).toHaveBeenCalledWith(
        testImageBuffer,
        expect.objectContaining(customOptions.processingOptions)
      );
    });
  });

  describe('getUserIdImage', () => {
    const userId = 'user_123';

    it('should retrieve user ID image successfully', async () => {
      const mockImageData = {
        imageData: testImageBuffer,
        mimeType: 'image/jpeg',
        filename: 'id_document.jpg',
        size: testImageBuffer.length
      };

      mockUserDatabase.getUserIdImage.mockResolvedValue(mockImageData);

      const result = await imageStorageService.getUserIdImage(userId);

      expect(result).toEqual(mockImageData);
      expect(mockUserDatabase.getUserIdImage).toHaveBeenCalledWith(userId);
    });

    it('should return null when no image found', async () => {
      mockUserDatabase.getUserIdImage.mockResolvedValue(null);

      const result = await imageStorageService.getUserIdImage(userId);

      expect(result).toBeNull();
    });

    it('should handle database errors', async () => {
      mockUserDatabase.getUserIdImage.mockRejectedValue(new Error('Database error'));

      await expect(imageStorageService.getUserIdImage(userId))
        .rejects.toThrow('Database error');
    });
  });

  describe('generateThumbnail', () => {
    const userId = 'user_123';

    it('should generate thumbnail for existing image', async () => {
      const mockImageData = {
        imageData: testImageBuffer,
        mimeType: 'image/jpeg',
        filename: 'id_document.jpg',
        size: testImageBuffer.length
      };

      mockUserDatabase.getUserIdImage.mockResolvedValue(mockImageData);
      mockImageProcessor.createThumbnail.mockResolvedValue(Buffer.from('thumbnail'));

      const result = await imageStorageService.generateThumbnail(userId, 200);

      expect(result).toEqual(Buffer.from('thumbnail'));
      expect(mockImageProcessor.createThumbnail).toHaveBeenCalledWith(testImageBuffer, 200);
    });

    it('should return null when no image exists', async () => {
      mockUserDatabase.getUserIdImage.mockResolvedValue(null);

      const result = await imageStorageService.generateThumbnail(userId);

      expect(result).toBeNull();
    });
  });

  describe('validateImageOnly', () => {
    const filename = 'test.jpg';
    const mimeType = 'image/jpeg';

    it('should validate image without storing', async () => {
      const mockValidation = {
        isValid: true,
        fileSize: testImageBuffer.length,
        fileType: mimeType
      };

      const mockQuality = {
        isAcceptable: true,
        issues: [],
        confidence: 0.9
      };

      mockImageProcessor.validateImage.mockResolvedValue(mockValidation);
      mockImageProcessor.assessImageQuality.mockResolvedValue(mockQuality);

      const result = await imageStorageService.validateImageOnly(
        testImageBuffer,
        filename,
        mimeType
      );

      expect(result.validation).toEqual(mockValidation);
      expect(result.qualityAssessment).toEqual(mockQuality);
      expect(mockUserDatabase.storeUserIdImage).not.toHaveBeenCalled();
    });

    it('should skip quality assessment for invalid images', async () => {
      mockImageProcessor.validateImage.mockResolvedValue({
        isValid: false,
        error: 'Invalid format',
        fileSize: testImageBuffer.length,
        fileType: mimeType
      });

      const result = await imageStorageService.validateImageOnly(
        testImageBuffer,
        filename,
        mimeType
      );

      expect(result.validation.isValid).toBe(false);
      expect(mockImageProcessor.assessImageQuality).not.toHaveBeenCalled();
    });
  });

  describe('userHasIdImage', () => {
    const userId = 'user_123';

    it('should return true when user has ID image', async () => {
      mockUserDatabase.userHasIdVerification.mockResolvedValue(true);

      const result = await imageStorageService.userHasIdImage(userId);

      expect(result).toBe(true);
      expect(mockUserDatabase.userHasIdVerification).toHaveBeenCalledWith(userId);
    });

    it('should return false when user has no ID image', async () => {
      mockUserDatabase.userHasIdVerification.mockResolvedValue(false);

      const result = await imageStorageService.userHasIdImage(userId);

      expect(result).toBe(false);
    });

    it('should return false on database errors', async () => {
      mockUserDatabase.userHasIdVerification.mockRejectedValue(new Error('Database error'));

      const result = await imageStorageService.userHasIdImage(userId);

      expect(result).toBe(false);
    });
  });

  describe('deleteUserIdImage', () => {
    const userId = 'user_123';

    it('should delete user ID image successfully', async () => {
      mockUserDatabase.storeUserIdImage.mockResolvedValue(true);

      const result = await imageStorageService.deleteUserIdImage(userId);

      expect(result).toBe(true);
      expect(mockUserDatabase.storeUserIdImage).toHaveBeenCalledWith(
        userId,
        expect.any(Buffer),
        '',
        ''
      );
    });

    it('should handle deletion failures', async () => {
      mockUserDatabase.storeUserIdImage.mockResolvedValue(false);

      const result = await imageStorageService.deleteUserIdImage(userId);

      expect(result).toBe(false);
    });
  });

  describe('getStorageStats', () => {
    it('should return storage statistics', async () => {
      mockUserDatabase.getUserStats.mockResolvedValue({
        totalUsers: 100,
        minorUsers: 10,
        usersWithInterests: 50,
        usersWithIdVerification: 25
      });

      const result = await imageStorageService.getStorageStats();

      expect(result.totalImages).toBe(25);
      expect(result.totalSize).toBe(0); // Not implemented yet
      expect(result.averageSize).toBe(0); // Not implemented yet
      expect(result.averageQuality).toBe(0); // Not implemented yet
    });

    it('should handle database errors gracefully', async () => {
      mockUserDatabase.getUserStats.mockRejectedValue(new Error('Database error'));

      const result = await imageStorageService.getStorageStats();

      expect(result.totalImages).toBe(0);
      expect(result.totalSize).toBe(0);
      expect(result.averageSize).toBe(0);
      expect(result.averageQuality).toBe(0);
    });
  });

  describe('cleanupImages', () => {
    it('should return cleanup count', async () => {
      const result = await imageStorageService.cleanupImages(30);

      expect(result).toBe(0); // Not implemented yet
    });
  });
});