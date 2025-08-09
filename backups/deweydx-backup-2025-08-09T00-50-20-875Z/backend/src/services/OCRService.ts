/**
 * OCR Service for processing ID documents using Google Vision API
 */

import { ImageAnnotatorClient } from '@google-cloud/vision';
import { OCRResult, ExtractedIDData, BoundingBox, DocumentType } from '@shared/types/idProcessing';
import { logger } from '../utils/logger';
import { IDDataExtractionService } from './IDDataExtractionService';
import { 
  createOCRErrorFromGoogleError, 
  OCRNoTextDetectedError,
  OCRConfigurationError,
  isOCRError 
} from './errors/OCRError';

export interface OCRServiceConfig {
  projectId?: string;
  keyFilename?: string;
}

export class OCRService {
  private client: ImageAnnotatorClient;
  private config: OCRServiceConfig;
  private dataExtractor: IDDataExtractionService;

  constructor(config: OCRServiceConfig = {}) {
    this.config = config;
    
    try {
      // Initialize Google Vision client
      const clientConfig: any = {};
      
      if (config.projectId) {
        clientConfig.projectId = config.projectId;
      }
      
      if (config.keyFilename) {
        clientConfig.keyFilename = config.keyFilename;
      }
      
      this.client = new ImageAnnotatorClient(clientConfig);
      this.dataExtractor = new IDDataExtractionService();
      
      logger.info('OCR Service initialized with Google Vision API');
    } catch (error) {
      logger.error('Failed to initialize OCR Service:', error);
      throw new OCRConfigurationError('Failed to initialize OCR service', error);
    }
  }

  /**
   * Process an image buffer and extract text using OCR
   */
  async processImage(imageBuffer: Buffer): Promise<OCRResult> {
    const startTime = Date.now();
    
    try {
      logger.info('Starting OCR processing for image');
      
      // Validate image buffer
      if (!imageBuffer || imageBuffer.length === 0) {
        throw new OCRNoTextDetectedError('Empty or invalid image buffer');
      }
      
      // Perform text detection with timeout and retry logic
      const [result] = await this.performTextDetectionWithRetry(imageBuffer);
      
      const detections = result.textAnnotations || [];
      
      if (detections.length === 0) {
        throw new OCRNoTextDetectedError('No text detected in the provided image');
      }
      
      // First annotation contains the full text
      const fullText = detections[0]?.description || '';
      
      // Extract bounding boxes for individual words/phrases
      const boundingBoxes: BoundingBox[] = detections.slice(1).map((detection: any) => {
        const vertices = detection.boundingPoly?.vertices || [];
        if (vertices.length < 2) {
          return {
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            confidence: detection.confidence || 0
          };
        }
        
        const x = Math.min(...vertices.map((v: any) => v.x || 0));
        const y = Math.min(...vertices.map((v: any) => v.y || 0));
        const maxX = Math.max(...vertices.map((v: any) => v.x || 0));
        const maxY = Math.max(...vertices.map((v: any) => v.y || 0));
        
        return {
          x,
          y,
          width: maxX - x,
          height: maxY - y,
          confidence: detection.confidence || 0
        };
      });
      
      // Log the raw OCR text for debugging
      logger.info('Raw OCR text extracted:', { 
        textLength: fullText.length,
        preview: fullText.substring(0, 200) + (fullText.length > 200 ? '...' : ''),
        fullText: fullText // Include full text for debugging
      });

      // Parse the extracted text to get structured data using enhanced extraction
      const extractionResult = this.dataExtractor.extractData(fullText);
      const parsedData = extractionResult.data;
      
      // Log the extraction results for debugging
      logger.info('Data extraction results:', {
        extractedFields: Object.keys(parsedData).filter(key => parsedData[key as keyof typeof parsedData]),
        confidence: extractionResult.confidence,
        fieldConfidences: extractionResult.fieldConfidences,
        parsedData
      });
      
      // Calculate overall confidence score combining OCR and extraction confidence
      const ocrConfidence = this.calculateOCRConfidence(detections);
      const confidence = this.combineConfidenceScores(ocrConfidence, extractionResult.confidence);
      
      const processingTime = Date.now() - startTime;
      
      logger.info(`OCR processing completed in ${processingTime}ms with confidence ${confidence}`);
      
      return {
        extractedText: fullText,
        parsedData,
        confidence,
        boundingBoxes
      };
      
    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      // Handle OCR-specific errors
      if (isOCRError(error)) {
        logger.error(`OCR processing failed after ${processingTime}ms:`, {
          code: error.code,
          message: error.message,
          isRetryable: error.isRetryable
        });
        throw error;
      }
      
      // Handle Google Vision API errors
      if (error && typeof error === 'object' && ('code' in error || 'status' in error)) {
        const ocrError = createOCRErrorFromGoogleError(error);
        logger.error(`OCR processing failed after ${processingTime}ms:`, {
          code: ocrError.code,
          message: ocrError.message,
          isRetryable: ocrError.isRetryable,
          originalError: error
        });
        throw ocrError;
      }
      
      // Handle unexpected errors
      logger.error(`Unexpected OCR processing error after ${processingTime}ms:`, error);
      throw createOCRErrorFromGoogleError({
        message: error instanceof Error ? error.message : 'Unknown error occurred during OCR processing',
        code: 'UNKNOWN'
      });
    }
  }

  /**
   * Perform text detection with retry logic for transient failures
   */
  private async performTextDetectionWithRetry(imageBuffer: Buffer, maxRetries: number = 3): Promise<any> {
    let lastError: any;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        logger.debug(`OCR attempt ${attempt}/${maxRetries}`);
        
        // Add timeout to the OCR request
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('OCR request timeout')), 30000); // 30 second timeout
        });
        
        const ocrPromise = this.client.textDetection({
          image: { content: imageBuffer }
        });
        
        const result = await Promise.race([ocrPromise, timeoutPromise]);
        
        // Validate the result
        if (!result || !Array.isArray(result) || result.length === 0) {
          throw new Error('Invalid OCR response received');
        }
        
        return result;
        
      } catch (error) {
        lastError = error;
        
        // Log the error for debugging
        logger.warn(`OCR attempt ${attempt} failed:`, {
          error: error instanceof Error ? error.message : 'Unknown error',
          attempt,
          maxRetries
        });
        
        // Check if error is retryable
        const ocrError = createOCRErrorFromGoogleError(error);
        
        if (!ocrError.isRetryable || attempt === maxRetries) {
          throw ocrError;
        }
        
        // Wait before retry with exponential backoff and jitter
        const baseDelay = 1000 * Math.pow(2, attempt - 1);
        const jitter = Math.random() * 1000; // Add up to 1 second of jitter
        const delay = Math.min(baseDelay + jitter, 10000); // Cap at 10 seconds
        
        logger.warn(`OCR attempt ${attempt} failed, retrying in ${Math.round(delay)}ms:`, {
          error: ocrError.message,
          code: ocrError.code
        });
        
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw createOCRErrorFromGoogleError(lastError);
  }

  /**
   * Calculate OCR confidence from Google Vision API results
   */
  private calculateOCRConfidence(detections: any[]): number {
    const ocrConfidences = detections
      .filter(d => d.confidence !== undefined)
      .map(d => d.confidence);
    
    return ocrConfidences.length > 0 
      ? ocrConfidences.reduce((sum, conf) => sum + conf, 0) / ocrConfidences.length 
      : 0.5;
  }

  /**
   * Combine OCR confidence with data extraction confidence
   */
  private combineConfidenceScores(ocrConfidence: number, extractionConfidence: number): number {
    // Weight OCR confidence at 40% and extraction confidence at 60%
    // Extraction confidence is more important for final data quality
    const combined = (ocrConfidence * 0.4) + (extractionConfidence * 0.6);
    return Math.round(combined * 100) / 100;
  }

  /**
   * Test the OCR service connection
   */
  async testConnection(): Promise<boolean> {
    try {
      // Create a simple test image buffer (1x1 white pixel PNG)
      const testImageBuffer = Buffer.from([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
        0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xDE, 0x00, 0x00, 0x00,
        0x0C, 0x49, 0x44, 0x41, 0x54, 0x08, 0xD7, 0x63, 0xF8, 0x0F, 0x00, 0x00,
        0x01, 0x00, 0x01, 0x5C, 0xC2, 0x8A, 0x8E, 0x00, 0x00, 0x00, 0x00, 0x49,
        0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82
      ]);
      
      await this.client.textDetection({
        image: { content: testImageBuffer }
      });
      
      logger.info('OCR service connection test successful');
      return true;
      
    } catch (error) {
      if (isOCRError(error)) {
        logger.error('OCR service connection test failed:', {
          code: error.code,
          message: error.message,
          isRetryable: error.isRetryable
        });
      } else {
        logger.error('OCR service connection test failed with unexpected error:', error);
      }
      return false;
    }
  }
}

// Factory function to create OCR service instance
export function createOCRService(): OCRService {
  const config: OCRServiceConfig = {};
  
  if (process.env.GOOGLE_CLOUD_PROJECT_ID) {
    config.projectId = process.env.GOOGLE_CLOUD_PROJECT_ID;
  }
  
  // Prefer GOOGLE_APPLICATION_CREDENTIALS (standard Google Cloud env var)
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    config.keyFilename = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  } else if (process.env.GOOGLE_CLOUD_KEY_FILE) {
    config.keyFilename = process.env.GOOGLE_CLOUD_KEY_FILE;
  }
  
  return new OCRService(config);
}