/**
 * Image Storage Service
 * Integrates image processing with database storage for ID documents
 */

import { ImageProcessingService, ProcessedImage } from './ImageProcessingService';
import { UserDatabaseService } from './UserDatabaseService';
import { auditLogService, AuditContext } from './AuditLogService';
import { logger } from '../utils/logger';
import { FileValidationResult, ImageQualityResult } from '@shared/types/idProcessing';

export interface StoredImageResult {
  imageId: string;
  processedImage: ProcessedImage;
  qualityAssessment: ImageQualityResult;
  thumbnailBuffer?: Buffer;
}

export interface ImageStorageOptions {
  generateThumbnail?: boolean;
  optimizeForOCR?: boolean;
  validateQuality?: boolean;
  processingOptions?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    format?: 'jpeg' | 'png' | 'webp';
  };
}

export class ImageStorageService {
  private imageProcessor: ImageProcessingService;
  private userDatabase: UserDatabaseService;

  constructor() {
    this.imageProcessor = new ImageProcessingService();
    this.userDatabase = new UserDatabaseService();
  }

  /**
   * Store user ID image with processing and validation
   */
  async storeUserIdImage(
    userId: string,
    imageBuffer: Buffer,
    originalFilename: string,
    mimeType: string,
    options: ImageStorageOptions = {},
    auditContext?: AuditContext
  ): Promise<StoredImageResult> {
    const startTime = Date.now();
    
    try {
      logger.info('Starting ID image storage process', {
        userId,
        filename: originalFilename,
        originalSize: imageBuffer.length,
        mimeType
      });

      // Step 1: Validate the uploaded image
      const validation = await this.imageProcessor.validateImage(
        imageBuffer,
        originalFilename,
        mimeType
      );

      if (!validation.isValid) {
        throw new Error(`Image validation failed: ${validation.error}`);
      }

      // Step 2: Assess image quality if requested
      let qualityAssessment: ImageQualityResult = {
        isAcceptable: true,
        issues: [],
        confidence: 1.0
      };

      if (options.validateQuality !== false) {
        qualityAssessment = await this.imageProcessor.assessImageQuality(imageBuffer);
        
        if (!qualityAssessment.isAcceptable) {
          logger.warn('Image quality assessment failed', {
            userId,
            issues: qualityAssessment.issues,
            confidence: qualityAssessment.confidence
          });
          
          // Don't throw error, but log the issues for potential user feedback
        }
      }

      // Step 3: Process the image for storage
      const processingOptions = {
        maxWidth: 2048,
        maxHeight: 2048,
        quality: 85,
        format: 'jpeg' as const,
        removeMetadata: true,
        ...options.processingOptions
      };

      const processedImage = await this.imageProcessor.processImage(
        imageBuffer,
        processingOptions
      );

      // Step 4: Generate thumbnail if requested
      let thumbnailBuffer: Buffer | undefined;
      if (options.generateThumbnail !== false) {
        thumbnailBuffer = await this.imageProcessor.createThumbnail(
          processedImage.buffer,
          300
        );
      }

      // Step 5: Optimize for OCR if requested
      let ocrOptimizedBuffer: Buffer | undefined;
      if (options.optimizeForOCR) {
        ocrOptimizedBuffer = await this.imageProcessor.optimizeForOCR(
          processedImage.buffer
        );
      }

      // Step 6: Store in database
      const success = await this.userDatabase.storeUserIdImage(
        userId,
        processedImage.buffer,
        processedImage.mimeType,
        originalFilename
      );

      if (!success) {
        throw new Error('Failed to store image in database');
      }

      // Log successful image storage
      if (auditContext) {
        await auditLogService.logEvent(
          'IMAGE_UPLOAD',
          'id_image',
          auditContext,
          {
            resourceId: imageId,
            filename: originalFilename,
            originalSize: imageBuffer.length,
            processedSize: processedImage.buffer.size,
            qualityScore: qualityAssessment.confidence
          },
          true
        );
      }

      // Step 7: Store thumbnail separately if generated
      if (thumbnailBuffer) {
        // For now, we'll include thumbnail in the response
        // In the future, we might want to store it separately
      }

      const processingTime = Date.now() - startTime;
      
      logger.info('ID image storage completed successfully', {
        userId,
        processingTime,
        originalSize: imageBuffer.length,
        processedSize: processedImage.buffer.size,
        compressionRatio: ((imageBuffer.length - processedImage.buffer.size) / imageBuffer.length * 100).toFixed(1) + '%',
        qualityScore: qualityAssessment.confidence
      });

      return {
        imageId: userId, // Using userId as imageId for now
        processedImage,
        qualityAssessment,
        thumbnailBuffer
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      logger.error('ID image storage failed', {
        userId,
        processingTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      throw error;
    }
  }

  /**
   * Retrieve user ID image from database
   */
  async getUserIdImage(userId: string, auditContext?: AuditContext): Promise<{
    imageData: Buffer;
    mimeType: string;
    filename: string;
    size: number;
  } | null> {
    try {
      logger.info('Retrieving ID image for user', { userId });

      const imageData = await this.userDatabase.getUserIdImage(userId);

      if (!imageData) {
        logger.info('No ID image found for user', { userId });
        return null;
      }

      logger.info('ID image retrieved successfully', {
        userId,
        size: imageData.size,
        mimeType: imageData.mimeType
      });

      // Log image access
      if (auditContext) {
        await auditLogService.logImageAccess(
          userId,
          userId, // Using userId as imageId for now
          'view',
          auditContext,
          true
        );
      }

      return imageData;

    } catch (error) {
      logger.error('Failed to retrieve ID image', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      throw error;
    }
  }

  /**
   * Generate thumbnail for existing stored image
   */
  async generateThumbnail(userId: string, maxSize: number = 300): Promise<Buffer | null> {
    try {
      const imageData = await this.getUserIdImage(userId);
      
      if (!imageData) {
        return null;
      }

      const thumbnail = await this.imageProcessor.createThumbnail(
        imageData.imageData,
        maxSize
      );

      logger.info('Thumbnail generated successfully', {
        userId,
        originalSize: imageData.size,
        thumbnailSize: thumbnail.length
      });

      return thumbnail;

    } catch (error) {
      logger.error('Failed to generate thumbnail', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      throw error;
    }
  }

  /**
   * Validate image without storing it
   */
  async validateImageOnly(
    imageBuffer: Buffer,
    originalFilename: string,
    mimeType: string
  ): Promise<{
    validation: FileValidationResult;
    qualityAssessment: ImageQualityResult;
  }> {
    try {
      logger.info('Validating image without storage', {
        filename: originalFilename,
        size: imageBuffer.length,
        mimeType
      });

      const validation = await this.imageProcessor.validateImage(
        imageBuffer,
        originalFilename,
        mimeType
      );

      let qualityAssessment: ImageQualityResult = {
        isAcceptable: true,
        issues: [],
        confidence: 1.0
      };

      if (validation.isValid) {
        qualityAssessment = await this.imageProcessor.assessImageQuality(imageBuffer);
      }

      return {
        validation,
        qualityAssessment
      };

    } catch (error) {
      logger.error('Image validation failed', {
        filename: originalFilename,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      throw error;
    }
  }

  /**
   * Check if user has stored ID image
   */
  async userHasIdImage(userId: string): Promise<boolean> {
    try {
      return await this.userDatabase.userHasIdVerification(userId);
    } catch (error) {
      logger.error('Failed to check if user has ID image', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return false;
    }
  }

  /**
   * Delete user ID image
   */
  async deleteUserIdImage(userId: string, reason: string = 'user_request', auditContext?: AuditContext): Promise<boolean> {
    try {
      logger.info('Deleting ID image for user', { userId });

      // For now, we'll set the image data to null
      // In a production system, you might want to keep audit logs
      const success = await this.userDatabase.storeUserIdImage(
        userId,
        Buffer.alloc(0), // Empty buffer
        '',
        ''
      );

      if (success) {
        logger.info('ID image deleted successfully', { userId });
        
        // Log successful deletion
        if (auditContext) {
          await auditLogService.logImageDeletion(
            userId,
            userId, // Using userId as imageId for now
            reason,
            auditContext,
            true
          );
        }
      } else {
        logger.warn('Failed to delete ID image', { userId });
        
        // Log failed deletion
        if (auditContext) {
          await auditLogService.logImageDeletion(
            userId,
            userId,
            reason,
            auditContext,
            false,
            'Failed to delete image from database'
          );
        }
      }

      return success;

    } catch (error) {
      logger.error('Failed to delete ID image', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return false;
    }
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<{
    totalImages: number;
    totalSize: number;
    averageSize: number;
    averageQuality: number;
  }> {
    try {
      // This would require additional database queries
      // For now, return basic stats from user database
      const userStats = await this.userDatabase.getUserStats();

      return {
        totalImages: userStats.usersWithIdVerification,
        totalSize: 0, // Would need to calculate from database
        averageSize: 0, // Would need to calculate from database
        averageQuality: 0 // Would need to track quality scores
      };

    } catch (error) {
      logger.error('Failed to get storage statistics', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return {
        totalImages: 0,
        totalSize: 0,
        averageSize: 0,
        averageQuality: 0
      };
    }
  }

  /**
   * Cleanup old or orphaned images
   */
  async cleanupImages(olderThanDays: number = 30): Promise<number> {
    try {
      logger.info('Starting image cleanup process', { olderThanDays });

      // This would require additional database logic to identify old images
      // For now, return 0 as no cleanup is performed
      
      logger.info('Image cleanup completed', { deletedCount: 0 });
      
      return 0;

    } catch (error) {
      logger.error('Image cleanup failed', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return 0;
    }
  }
}

// Factory function to create image storage service instance
export function createImageStorageService(): ImageStorageService {
  return new ImageStorageService();
}