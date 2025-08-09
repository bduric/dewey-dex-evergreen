/**
 * Image Processing Service
 * Handles image validation, optimization, compression, and quality assessment
 */

import sharp from 'sharp';
import { logger } from '../utils/logger';
import { FileValidationResult, ImageQualityResult } from '@shared/types/idProcessing';

export interface ImageProcessingOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'jpeg' | 'png' | 'webp';
  removeMetadata?: boolean;
}

export interface ProcessedImage {
  buffer: Buffer;
  format: string;
  width: number;
  height: number;
  size: number;
  mimeType: string;
}

export class ImageProcessingService {
  // Default processing options
  private static readonly DEFAULT_OPTIONS: Required<ImageProcessingOptions> = {
    maxWidth: 2048,
    maxHeight: 2048,
    quality: 85,
    format: 'jpeg',
    removeMetadata: true
  };

  // Supported image formats
  private static readonly SUPPORTED_FORMATS = [
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/webp',
    'image/tiff',
    'image/bmp'
  ];

  // Maximum file size (10MB)
  private static readonly MAX_FILE_SIZE = 10 * 1024 * 1024;

  // Minimum dimensions for ID documents
  private static readonly MIN_WIDTH = 300;
  private static readonly MIN_HEIGHT = 200;

  /**
   * Validate uploaded image file
   */
  async validateImage(buffer: Buffer, originalName: string, mimeType: string): Promise<FileValidationResult> {
    try {
      // Check file size
      if (buffer.length > ImageProcessingService.MAX_FILE_SIZE) {
        return {
          isValid: false,
          error: `File size too large. Maximum size is ${ImageProcessingService.MAX_FILE_SIZE / (1024 * 1024)}MB`,
          fileSize: buffer.length,
          fileType: mimeType
        };
      }

      // Check MIME type
      if (!ImageProcessingService.SUPPORTED_FORMATS.includes(mimeType.toLowerCase())) {
        return {
          isValid: false,
          error: `Unsupported file format. Supported formats: ${ImageProcessingService.SUPPORTED_FORMATS.join(', ')}`,
          fileSize: buffer.length,
          fileType: mimeType
        };
      }

      // Validate image using Sharp
      const metadata = await sharp(buffer).metadata();

      if (!metadata.width || !metadata.height) {
        return {
          isValid: false,
          error: 'Invalid image: Unable to determine image dimensions',
          fileSize: buffer.length,
          fileType: mimeType
        };
      }

      // Check minimum dimensions
      if (metadata.width < ImageProcessingService.MIN_WIDTH || metadata.height < ImageProcessingService.MIN_HEIGHT) {
        return {
          isValid: false,
          error: `Image too small. Minimum dimensions: ${ImageProcessingService.MIN_WIDTH}x${ImageProcessingService.MIN_HEIGHT}px`,
          fileSize: buffer.length,
          fileType: mimeType
        };
      }

      // Check if image is corrupted
      try {
        await sharp(buffer).png().toBuffer();
      } catch (error) {
        return {
          isValid: false,
          error: 'Image appears to be corrupted or invalid',
          fileSize: buffer.length,
          fileType: mimeType
        };
      }

      logger.info('Image validation successful', {
        filename: originalName,
        dimensions: `${metadata.width}x${metadata.height}`,
        format: metadata.format,
        size: buffer.length
      });

      return {
        isValid: true,
        fileSize: buffer.length,
        fileType: mimeType
      };

    } catch (error) {
      logger.error('Image validation failed:', error);
      return {
        isValid: false,
        error: 'Failed to validate image: ' + (error instanceof Error ? error.message : 'Unknown error'),
        fileSize: buffer.length,
        fileType: mimeType
      };
    }
  }

  /**
   * Process and optimize image for storage and OCR
   */
  async processImage(buffer: Buffer, options: ImageProcessingOptions = {}): Promise<ProcessedImage> {
    try {
      const opts = { ...ImageProcessingService.DEFAULT_OPTIONS, ...options };
      
      logger.info('Starting image processing', { options: opts });

      let pipeline = sharp(buffer);

      // Remove metadata if requested (for privacy)
      if (opts.removeMetadata) {
        pipeline = pipeline.withMetadata({});
      }

      // Resize if image is too large
      pipeline = pipeline.resize(opts.maxWidth, opts.maxHeight, {
        fit: 'inside',
        withoutEnlargement: true
      });

      // Convert to specified format with quality settings
      switch (opts.format) {
        case 'jpeg':
          pipeline = pipeline.jpeg({ 
            quality: opts.quality,
            progressive: true,
            mozjpeg: true
          });
          break;
        case 'png':
          pipeline = pipeline.png({ 
            compressionLevel: 9,
            progressive: true
          });
          break;
        case 'webp':
          pipeline = pipeline.webp({ 
            quality: opts.quality,
            effort: 6
          });
          break;
      }

      // Process the image
      const processedBuffer = await pipeline.toBuffer();
      const metadata = await sharp(processedBuffer).metadata();

      const result: ProcessedImage = {
        buffer: processedBuffer,
        format: opts.format,
        width: metadata.width || 0,
        height: metadata.height || 0,
        size: processedBuffer.length,
        mimeType: `image/${opts.format}`
      };

      logger.info('Image processing completed', {
        originalSize: buffer.length,
        processedSize: result.size,
        compressionRatio: ((buffer.length - result.size) / buffer.length * 100).toFixed(1) + '%',
        dimensions: `${result.width}x${result.height}`,
        format: result.format
      });

      return result;

    } catch (error) {
      logger.error('Image processing failed:', error);
      throw new Error(`Image processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Assess image quality for OCR processing
   */
  async assessImageQuality(buffer: Buffer): Promise<ImageQualityResult> {
    try {
      const metadata = await sharp(buffer).metadata();
      const issues: string[] = [];
      let confidence = 1.0;

      // Check image dimensions
      if (!metadata.width || !metadata.height) {
        issues.push('Unable to determine image dimensions');
        confidence -= 0.5;
      } else {
        // Check if image is too small for good OCR
        if (metadata.width < 800 || metadata.height < 600) {
          issues.push('Image resolution may be too low for optimal text recognition');
          confidence -= 0.2;
        }

        // Check aspect ratio (ID cards are typically rectangular)
        const aspectRatio = metadata.width / metadata.height;
        if (aspectRatio < 1.3 || aspectRatio > 2.0) {
          issues.push('Image aspect ratio doesn\'t match typical ID document proportions');
          confidence -= 0.1;
        }
      }

      // Check image format
      if (metadata.format && !['jpeg', 'png', 'webp'].includes(metadata.format)) {
        issues.push('Image format may not be optimal for text recognition');
        confidence -= 0.1;
      }

      // Estimate blur using Laplacian variance (basic implementation)
      try {
        const grayBuffer = await sharp(buffer)
          .greyscale()
          .raw()
          .toBuffer();
        
        const blurScore = this.calculateBlurScore(grayBuffer, metadata.width || 0, metadata.height || 0);
        
        if (blurScore < 100) {
          issues.push('Image appears to be blurry or out of focus');
          confidence -= 0.3;
        } else if (blurScore < 200) {
          issues.push('Image may be slightly blurry');
          confidence -= 0.1;
        }
      } catch (error) {
        logger.warn('Could not assess image blur:', error);
      }

      // Check file size (very small files might be low quality)
      if (buffer.length < 50000) { // 50KB
        issues.push('Image file size is very small, which may indicate low quality');
        confidence -= 0.1;
      }

      // Ensure confidence doesn't go below 0
      confidence = Math.max(0, confidence);

      const isAcceptable = confidence >= 0.6 && issues.length < 3;

      logger.info('Image quality assessment completed', {
        confidence,
        issues: issues.length,
        isAcceptable,
        dimensions: metadata.width && metadata.height ? `${metadata.width}x${metadata.height}` : 'unknown'
      });

      return {
        isAcceptable,
        issues,
        confidence
      };

    } catch (error) {
      logger.error('Image quality assessment failed:', error);
      return {
        isAcceptable: false,
        issues: ['Failed to assess image quality: ' + (error instanceof Error ? error.message : 'Unknown error')],
        confidence: 0
      };
    }
  }

  /**
   * Create thumbnail for preview purposes
   */
  async createThumbnail(buffer: Buffer, maxSize: number = 300): Promise<Buffer> {
    try {
      return await sharp(buffer)
        .resize(maxSize, maxSize, {
          fit: 'inside',
          withoutEnlargement: true
        })
        .jpeg({ quality: 80 })
        .toBuffer();
    } catch (error) {
      logger.error('Thumbnail creation failed:', error);
      throw new Error(`Thumbnail creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Convert image to optimal format for OCR processing
   */
  async optimizeForOCR(buffer: Buffer): Promise<Buffer> {
    try {
      // Convert to high-contrast grayscale JPEG for better OCR results
      return await sharp(buffer)
        .greyscale()
        .normalize() // Enhance contrast
        .sharpen() // Enhance text clarity
        .jpeg({ 
          quality: 95, // High quality for OCR
          progressive: false // Baseline JPEG for compatibility
        })
        .toBuffer();
    } catch (error) {
      logger.error('OCR optimization failed:', error);
      throw new Error(`OCR optimization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Calculate blur score using Laplacian variance
   * Higher scores indicate sharper images
   */
  private calculateBlurScore(grayBuffer: Buffer, width: number, height: number): number {
    if (width === 0 || height === 0 || grayBuffer.length === 0) {
      return 0;
    }

    // Simple Laplacian kernel for edge detection
    const laplacianKernel = [
      0, -1, 0,
      -1, 4, -1,
      0, -1, 0
    ];

    let variance = 0;
    let mean = 0;
    let count = 0;

    // Apply Laplacian filter (simplified version)
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let sum = 0;
        
        // Apply 3x3 kernel
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const pixelIndex = (y + ky) * width + (x + kx);
            const kernelIndex = (ky + 1) * 3 + (kx + 1);
            sum += grayBuffer[pixelIndex] * laplacianKernel[kernelIndex];
          }
        }
        
        mean += Math.abs(sum);
        count++;
      }
    }

    if (count > 0) {
      mean /= count;
      
      // Calculate variance
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          let sum = 0;
          
          for (let ky = -1; ky <= 1; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
              const pixelIndex = (y + ky) * width + (x + kx);
              const kernelIndex = (ky + 1) * 3 + (kx + 1);
              sum += grayBuffer[pixelIndex] * laplacianKernel[kernelIndex];
            }
          }
          
          variance += Math.pow(Math.abs(sum) - mean, 2);
        }
      }
      
      variance /= count;
    }

    return variance;
  }

  /**
   * Get supported image formats
   */
  static getSupportedFormats(): string[] {
    return [...ImageProcessingService.SUPPORTED_FORMATS];
  }

  /**
   * Get maximum file size
   */
  static getMaxFileSize(): number {
    return ImageProcessingService.MAX_FILE_SIZE;
  }

  /**
   * Get minimum dimensions
   */
  static getMinDimensions(): { width: number; height: number } {
    return {
      width: ImageProcessingService.MIN_WIDTH,
      height: ImageProcessingService.MIN_HEIGHT
    };
  }
}

// Factory function to create image processing service instance
export function createImageProcessingService(): ImageProcessingService {
  return new ImageProcessingService();
}