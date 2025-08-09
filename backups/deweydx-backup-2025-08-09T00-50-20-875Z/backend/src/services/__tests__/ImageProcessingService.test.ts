/**
 * Unit tests for Image Processing Service
 */

import { ImageProcessingService } from '../ImageProcessingService';
import sharp from 'sharp';

// Mock logger
jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }
}));

describe('ImageProcessingService', () => {
  let imageProcessingService: ImageProcessingService;
  let testImageBuffer: Buffer;

  beforeAll(async () => {
    // Create a test image buffer (100x100 white PNG)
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
    imageProcessingService = new ImageProcessingService();
  });

  describe('validateImage', () => {
    it('should validate a valid image', async () => {
      const result = await imageProcessingService.validateImage(
        testImageBuffer,
        'test.png',
        'image/png'
      );

      expect(result.isValid).toBe(true);
      expect(result.fileSize).toBe(testImageBuffer.length);
      expect(result.fileType).toBe('image/png');
      expect(result.error).toBeUndefined();
    });

    it('should reject unsupported file formats', async () => {
      const result = await imageProcessingService.validateImage(
        testImageBuffer,
        'test.gif',
        'image/gif'
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Unsupported file format');
    });

    it('should reject files that are too large', async () => {
      // Create a buffer larger than the max size
      const largeBuffer = Buffer.alloc(15 * 1024 * 1024); // 15MB
      
      const result = await imageProcessingService.validateImage(
        largeBuffer,
        'large.png',
        'image/png'
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('File size too large');
    });

    it('should reject images that are too small', async () => {
      // Create a very small image
      const smallImageBuffer = await sharp({
        create: {
          width: 100,
          height: 100,
          channels: 3,
          background: { r: 255, g: 255, b: 255 }
        }
      })
      .png()
      .toBuffer();

      const result = await imageProcessingService.validateImage(
        smallImageBuffer,
        'small.png',
        'image/png'
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Image too small');
    });

    it('should handle corrupted image data', async () => {
      const corruptedBuffer = Buffer.from('not an image');
      
      const result = await imageProcessingService.validateImage(
        corruptedBuffer,
        'corrupt.png',
        'image/png'
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('processImage', () => {
    it('should process image with default options', async () => {
      const result = await imageProcessingService.processImage(testImageBuffer);

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.format).toBe('jpeg');
      expect(result.width).toBeGreaterThan(0);
      expect(result.height).toBeGreaterThan(0);
      expect(result.size).toBeGreaterThan(0);
      expect(result.mimeType).toBe('image/jpeg');
    });

    it('should resize large images', async () => {
      // Create a large image
      const largeImageBuffer = await sharp({
        create: {
          width: 4000,
          height: 3000,
          channels: 3,
          background: { r: 255, g: 255, b: 255 }
        }
      })
      .png()
      .toBuffer();

      const result = await imageProcessingService.processImage(largeImageBuffer, {
        maxWidth: 2048,
        maxHeight: 2048
      });

      expect(result.width).toBeLessThanOrEqual(2048);
      expect(result.height).toBeLessThanOrEqual(2048);
    });

    it('should convert to specified format', async () => {
      const result = await imageProcessingService.processImage(testImageBuffer, {
        format: 'png'
      });

      expect(result.format).toBe('png');
      expect(result.mimeType).toBe('image/png');
    });

    it('should compress images', async () => {
      const result = await imageProcessingService.processImage(testImageBuffer, {
        quality: 50
      });

      // Processed image should typically be smaller than original
      expect(result.size).toBeLessThan(testImageBuffer.length);
    });
  });

  describe('assessImageQuality', () => {
    it('should assess quality of a good image', async () => {
      const result = await imageProcessingService.assessImageQuality(testImageBuffer);

      expect(result.confidence).toBeGreaterThan(0);
      expect(result.issues).toBeInstanceOf(Array);
      expect(typeof result.isAcceptable).toBe('boolean');
    });

    it('should detect small images', async () => {
      const smallImageBuffer = await sharp({
        create: {
          width: 400,
          height: 300,
          channels: 3,
          background: { r: 255, g: 255, b: 255 }
        }
      })
      .png()
      .toBuffer();

      const result = await imageProcessingService.assessImageQuality(smallImageBuffer);

      expect(result.issues.some(issue => issue.includes('resolution'))).toBe(true);
      expect(result.confidence).toBeLessThan(1.0);
    });

    it('should detect unusual aspect ratios', async () => {
      const squareImageBuffer = await sharp({
        create: {
          width: 1000,
          height: 1000,
          channels: 3,
          background: { r: 255, g: 255, b: 255 }
        }
      })
      .png()
      .toBuffer();

      const result = await imageProcessingService.assessImageQuality(squareImageBuffer);

      expect(result.issues.some(issue => issue.includes('aspect ratio'))).toBe(true);
    });
  });

  describe('createThumbnail', () => {
    it('should create a thumbnail', async () => {
      const thumbnail = await imageProcessingService.createThumbnail(testImageBuffer, 200);

      expect(thumbnail).toBeInstanceOf(Buffer);
      expect(thumbnail.length).toBeLessThan(testImageBuffer.length);

      // Verify thumbnail dimensions
      const metadata = await sharp(thumbnail).metadata();
      expect(metadata.width).toBeLessThanOrEqual(200);
      expect(metadata.height).toBeLessThanOrEqual(200);
    });

    it('should not enlarge small images', async () => {
      const smallImageBuffer = await sharp({
        create: {
          width: 100,
          height: 100,
          channels: 3,
          background: { r: 255, g: 255, b: 255 }
        }
      })
      .png()
      .toBuffer();

      const thumbnail = await imageProcessingService.createThumbnail(smallImageBuffer, 200);
      const metadata = await sharp(thumbnail).metadata();

      expect(metadata.width).toBeLessThanOrEqual(100);
      expect(metadata.height).toBeLessThanOrEqual(100);
    });
  });

  describe('optimizeForOCR', () => {
    it('should optimize image for OCR', async () => {
      const optimized = await imageProcessingService.optimizeForOCR(testImageBuffer);

      expect(optimized).toBeInstanceOf(Buffer);
      
      // Verify it's a grayscale JPEG
      const metadata = await sharp(optimized).metadata();
      expect(metadata.format).toBe('jpeg');
      expect(metadata.channels).toBe(1); // Grayscale
    });
  });

  describe('static methods', () => {
    it('should return supported formats', () => {
      const formats = ImageProcessingService.getSupportedFormats();
      
      expect(formats).toBeInstanceOf(Array);
      expect(formats.length).toBeGreaterThan(0);
      expect(formats).toContain('image/jpeg');
      expect(formats).toContain('image/png');
    });

    it('should return max file size', () => {
      const maxSize = ImageProcessingService.getMaxFileSize();
      
      expect(typeof maxSize).toBe('number');
      expect(maxSize).toBeGreaterThan(0);
    });

    it('should return minimum dimensions', () => {
      const minDimensions = ImageProcessingService.getMinDimensions();
      
      expect(minDimensions).toHaveProperty('width');
      expect(minDimensions).toHaveProperty('height');
      expect(minDimensions.width).toBeGreaterThan(0);
      expect(minDimensions.height).toBeGreaterThan(0);
    });
  });

  describe('error handling', () => {
    it('should handle processing errors gracefully', async () => {
      const invalidBuffer = Buffer.from('invalid image data');
      
      await expect(imageProcessingService.processImage(invalidBuffer))
        .rejects
        .toThrow('Image processing failed');
    });

    it('should handle thumbnail creation errors', async () => {
      const invalidBuffer = Buffer.from('invalid image data');
      
      await expect(imageProcessingService.createThumbnail(invalidBuffer))
        .rejects
        .toThrow('Thumbnail creation failed');
    });

    it('should handle OCR optimization errors', async () => {
      const invalidBuffer = Buffer.from('invalid image data');
      
      await expect(imageProcessingService.optimizeForOCR(invalidBuffer))
        .rejects
        .toThrow('OCR optimization failed');
    });
  });
});