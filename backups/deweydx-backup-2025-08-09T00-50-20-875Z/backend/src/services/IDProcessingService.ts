import { IIDProcessingService } from './interfaces/IIDProcessingService';
import { IDProcessingRequest, IDProcessingResult } from '@shared/types/idProcessing';
import { ModernOCRService } from './ModernOCRService';
import { IDDataExtractionService } from './IDDataExtractionService';
import { ImageProcessingService } from './ImageProcessingService';
import { ImageStorageService } from './ImageStorageService';
import { IDProcessingDatabaseService } from './IDProcessingDatabaseService';
import { auditLogService, AuditContext } from './AuditLogService';
import { ApiError } from '../utils/ApiError';
import { v4 as uuidv4 } from 'uuid';

/**
 * Service for processing ID images
 * Orchestrates OCR, data extraction, storage, and database operations
 */
export class IDProcessingService implements IIDProcessingService {
  private ocrService: ModernOCRService;
  private dataExtractionService: IDDataExtractionService;
  private imageProcessingService: ImageProcessingService;
  private imageStorageService: ImageStorageService;
  private databaseService: IDProcessingDatabaseService;

  constructor() {
    this.ocrService = new ModernOCRService();
    this.dataExtractionService = new IDDataExtractionService();
    this.imageProcessingService = new ImageProcessingService();
    this.imageStorageService = new ImageStorageService();
    this.databaseService = new IDProcessingDatabaseService();
  }

  /**
   * Process an ID image through OCR and extract data
   */
  async processIDImage(request: IDProcessingRequest, auditContext?: AuditContext): Promise<IDProcessingResult> {
    const startTime = Date.now();
    const imageId = uuidv4();

    // Log image upload attempt
    if (request.userId && auditContext) {
      await auditLogService.logImageUpload(
        request.userId,
        request.fileName,
        request.imageBuffer.length,
        auditContext,
        true
      );
    }

    try {
      // Step 1: Process and optimize the image
      const processedImageBuffer = await this.imageProcessingService.processImage(
        request.imageBuffer,
        {
          maxWidth: 2048,
          maxHeight: 2048,
          quality: 85,
          format: 'jpeg'
        }
      );

      // Step 2: Store the processed image (for now, we'll create a simple URL)
      const imageUrl = `id-images/${imageId}.jpg`;

      // Step 3: Process with Azure Form Recognizer
      const ocrResult = await this.ocrService.processImage(processedImageBuffer.buffer, request.fileName);
      
      // Step 4: Extract structured data (Azure already provides structured data, 
      // but we still use the extraction service for consistency and fallback parsing)
      const extractedData = this.dataExtractionService.extractData(ocrResult.extractedText);

      // Log OCR processing
      if (request.userId && auditContext) {
        await auditLogService.logOCRProcessing(
          request.userId,
          imageId,
          Date.now() - startTime,
          ocrResult.confidence,
          auditContext,
          true
        );
      }

      // Step 5: Calculate processing time
      const processingTimeMs = Date.now() - startTime;

      // Step 6: Log the processing attempt to database
      if (request.userId) {
        const processingLog = await this.databaseService.createProcessingLog(request.userId, imageUrl);
        await this.databaseService.updateWithResults(
          processingLog.id,
          ocrResult.extractedText,
          extractedData.data,
          ocrResult.confidence,
          processingTimeMs
        );
      }

      // Step 5: Calculate processing time
      const finalProcessingTime = Date.now() - startTime;

      // Step 6: Log the processing attempt to database
      if (request.userId) {
        const processingLog = await this.databaseService.createProcessingLog(request.userId, imageUrl);
        await this.databaseService.updateWithResults(
          processingLog.id,
          ocrResult.extractedText,
          extractedData.data,
          ocrResult.confidence,
          finalProcessingTime
        );
      }

      // Step 7: Return the result
      const result: IDProcessingResult = {
        imageId,
        imageUrl,
        extractedData: extractedData.data,
        ocrRawText: ocrResult.extractedText,
        confidence: ocrResult.confidence,
        processingTimeMs: finalProcessingTime
      };

      return result;

    } catch (error) {
      const processingTimeMs = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      // Log the failed processing attempt
      try {
        if (request.userId) {
          const processingLog = await this.databaseService.createProcessingLog(request.userId, '');
          await this.databaseService.updateWithError(processingLog.id, errorMessage, processingTimeMs);
        }

        // Log audit event for failed processing
        if (request.userId && auditContext) {
          await auditLogService.logImageUpload(
            request.userId,
            request.fileName,
            request.imageBuffer.length,
            auditContext,
            false,
            errorMessage
          );
        }
      } catch (dbError) {
        console.error('Failed to log processing error to database:', dbError);
      }

      // Re-throw as ApiError for consistent error handling
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        'ID_PROCESSING_FAILED',
        `Failed to process ID image: ${errorMessage}`,
        500
      );
    }
  }
}