/**
 * Modern OCR Service using Azure Form Recognizer
 * Replaces Google Vision with more accurate document processing
 */

import { OCRResult } from '../../../shared/src/types/idProcessing';
import { logger } from '../utils/logger';
import { AzureFormRecognizerService } from './AzureFormRecognizerService';
import { 
  OCRError, 
  OCRServiceUnavailableError, 
  OCRQuotaExceededError, 
  OCRInvalidImageError, 
  OCRNoTextDetectedError, 
  OCRAuthenticationError, 
  OCRConfigurationError
} from './errors/OCRError';

export class ModernOCRService {
  private azureService: AzureFormRecognizerService;

  constructor() {
    try {
      this.azureService = new AzureFormRecognizerService();
      logger.info('Modern OCR Service initialized with Azure Form Recognizer');
    } catch (error) {
      logger.error('Failed to initialize Modern OCR Service:', error);
      throw new OCRConfigurationError('Failed to initialize Azure Form Recognizer');
    }
  }

  /**
   * Process image using Azure Form Recognizer
   */
  async processImage(imageBuffer: Buffer, originalFilename?: string): Promise<OCRResult> {
    try {
      logger.info('Processing image with Azure Form Recognizer');

      const result = await this.azureService.processIDDocument(imageBuffer, originalFilename);

      // Convert Azure result to OCRResult format
      const ocrResult: OCRResult = {
        extractedText: this.convertToPlainText(result.extractedData),
        confidence: result.confidence,
        boundingBoxes: [] // Azure provides this but we don't need it for now
      };

      logger.info('Azure Form Recognizer processing completed', {
        confidence: ocrResult.confidence,
        textLength: ocrResult.extractedText.length
      });

      return ocrResult;

    } catch (error) {
      logger.error('Azure Form Recognizer processing failed:', error);
      
      // Try fallback to old OCR service
      logger.info('Attempting fallback to legacy OCR service...');
      
      try {
        const { OCRService } = await import('./OCRService');
        const fallbackOCR = new OCRService();
        const fallbackResult = await fallbackOCR.processImage(imageBuffer);
        
        logger.info('Fallback OCR succeeded', {
          confidence: fallbackResult.confidence,
          textLength: fallbackResult.extractedText.length
        });
        
        return fallbackResult;
        
      } catch (fallbackError) {
        logger.error('Fallback OCR also failed:', fallbackError);
        
        // Map Azure errors to OCR errors
        if (error instanceof Error) {
          const message = error.message.toLowerCase();
          
          if (message.includes('unauthorized') || message.includes('authentication')) {
            throw new OCRAuthenticationError('Azure Form Recognizer authentication failed');
          }
          
          if (message.includes('quota') || message.includes('rate limit')) {
            throw new OCRQuotaExceededError('Azure Form Recognizer quota exceeded');
          }
          
          if (message.includes('no document') || message.includes('no text')) {
            throw new OCRNoTextDetectedError('No text detected in document');
          }
          
          if (message.includes('invalid') || message.includes('unsupported')) {
            throw new OCRInvalidImageError('Invalid or unsupported image format');
          }
          
          if (message.includes('service unavailable') || message.includes('timeout')) {
            throw new OCRServiceUnavailableError('Azure Form Recognizer service unavailable');
          }
        }
        
        throw new OCRError('Both Azure and fallback OCR failed', error instanceof Error ? error.message : 'Unknown error');
      }
    }
  }

  /**
   * Convert structured Azure data back to plain text format
   * This maintains compatibility with existing code that expects plain text
   */
  private convertToPlainText(extractedData: any): string {
    const lines: string[] = [];
    
    // Add document type
    if (extractedData.documentType) {
      lines.push(extractedData.documentType === 'DRIVERS_LICENSE' ? 'DRIVER LICENSE' : 'STATE ID');
    }
    
    // Add name information
    if (extractedData.firstName && extractedData.lastName) {
      lines.push(`Name`);
      lines.push(extractedData.lastName.toUpperCase());
      lines.push(extractedData.firstName.toUpperCase());
    }
    
    // Add address information
    if (extractedData.address) {
      lines.push(extractedData.address.toUpperCase());
    }
    
    if (extractedData.city && extractedData.state && extractedData.zipCode) {
      lines.push(`${extractedData.city.toUpperCase()}, ${extractedData.state.toUpperCase()} ${extractedData.zipCode}`);
    }
    
    // Add date of birth
    if (extractedData.dateOfBirth) {
      lines.push(`DOB: ${extractedData.dateOfBirth}`);
    }
    
    const plainText = lines.join('\n');
    
    logger.debug('Converted Azure data to plain text:', {
      originalData: extractedData,
      plainText: plainText.substring(0, 200)
    });
    
    return plainText;
  }

  /**
   * Test connection to Azure Form Recognizer
   */
  async testConnection(): Promise<boolean> {
    try {
      // Create a small test image buffer (1x1 pixel white image)
      const testImageBuffer = Buffer.from([
        0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
        0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43
      ]);
      
      await this.processImage(testImageBuffer);
      return true;
    } catch (error) {
      logger.warn('Azure Form Recognizer connection test failed:', error);
      return false;
    }
  }
}

/**
 * Factory function to create OCR service
 */
export function createModernOCRService(): ModernOCRService {
  return new ModernOCRService();
}