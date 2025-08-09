import { DocumentAnalysisClient, AzureKeyCredential } from '@azure/ai-form-recognizer';
import { ExtractedIDData } from '../../../shared/src/types/idProcessing';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';
import { ImageConversionService } from './ImageConversionService';

/**
 * Azure Form Recognizer service for ID document processing
 * Provides more accurate field extraction than generic OCR
 */
export class AzureFormRecognizerService {
  private client: DocumentAnalysisClient;
  private readonly modelId = 'prebuilt-idDocument'; // Use pre-built ID model
  private readonly customModelIds: string[] = []; // Add your custom model IDs here

  constructor() {
    const endpoint = process.env.AZURE_FORM_RECOGNIZER_ENDPOINT;
    const apiKey = process.env.AZURE_FORM_RECOGNIZER_API_KEY;

    if (!endpoint || !apiKey) {
      throw new Error('Azure Form Recognizer credentials not configured');
    }

    this.client = new DocumentAnalysisClient(
      endpoint,
      new AzureKeyCredential(apiKey)
    );
  }

  /**
   * Process ID document using Azure Form Recognizer
   */
  async processIDDocument(imageBuffer: Buffer, originalFilename?: string): Promise<{
    extractedData: ExtractedIDData;
    confidence: number;
    rawResponse: any;
  }> {
    try {
      logger.info('Starting Azure Form Recognizer processing');

      // Preprocess image for better OCR results
      const processedBuffer = await this.preprocessImage(imageBuffer, originalFilename);

      // Analyze the document using the pre-built ID model
      const poller = await this.client.beginAnalyzeDocument(
        this.modelId,
        processedBuffer
      );

      const result = await poller.pollUntilDone();
      
      if (!result.documents || result.documents.length === 0) {
        throw new ApiError('NO_DOCUMENT_DETECTED', 'No ID document detected in image', 422);
      }

      const document = result.documents[0];
      logger.info('Azure Form Recognizer completed', { 
        confidence: document.confidence,
        fieldsFound: Object.keys(document.fields || {}).length
      });

      // Extract structured data from Azure response
      const extractedData = this.mapAzureFieldsToExtractedData(document.fields || {});
      
      return {
        extractedData,
        confidence: document.confidence || 0,
        rawResponse: result
      };

    } catch (error) {
      logger.error('Azure Form Recognizer error:', error);
      
      if (error instanceof ApiError) {
        throw error;
      }
      
      throw new ApiError(
        'AZURE_PROCESSING_FAILED',
        `Azure Form Recognizer failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        500
      );
    }
  }

  /**
   * Map Azure Form Recognizer fields to our ExtractedIDData format
   */
  private mapAzureFieldsToExtractedData(fields: any): ExtractedIDData {
    logger.info('Raw Azure fields received:', JSON.stringify(fields, null, 2));
    
    const extractedData: ExtractedIDData = {
      documentType: this.mapDocumentType(fields.DocumentType?.value),
      firstName: this.extractFieldValue(fields.FirstName, 'name') || 
                 this.extractFieldValue(fields.GivenName, 'name') || 
                 this.extractFieldValue(fields.GivenNames, 'name') || '',
      lastName: this.extractFieldValue(fields.LastName, 'name') || 
                this.extractFieldValue(fields.Surname, 'name') || 
                this.extractFieldValue(fields.FamilyName, 'name') || '',
      fullName: this.extractFieldValue(fields.FullName, 'name') || '',
      address: this.buildAddress(fields),
      city: this.extractFieldValue(fields.Address?.value?.city, 'text') || 
            this.extractFieldValue(fields.City, 'text') || '',
      state: this.extractFieldValue(fields.Address?.value?.state, 'text') || 
             this.extractFieldValue(fields.State, 'text') || 
             this.extractFieldValue(fields.Region, 'text') || '',
      zipCode: this.extractFieldValue(fields.Address?.value?.postalCode, 'text') || 
               this.extractFieldValue(fields.PostalCode, 'text') || 
               this.extractFieldValue(fields.ZipCode, 'text') || '',
      dateOfBirth: this.formatDate(fields.DateOfBirth?.value) || 
                   this.formatDate(fields.BirthDate?.value) || 
                   this.formatDate(fields.DOB?.value) || '',
      imageUrl: '', // Will be set by calling service
      ocrConfidence: 0 // Will be set by calling service
    };

    // Build full name if not directly available
    if (!extractedData.fullName && extractedData.firstName && extractedData.lastName) {
      extractedData.fullName = `${extractedData.firstName} ${extractedData.lastName}`;
    }

    logger.info('Mapped Azure fields to extracted data:', extractedData);
    return extractedData;
  }

  /**
   * Extract field value with confidence checking and validation
   */
  private extractFieldValue(field: any, fieldType?: 'name' | 'address' | 'date' | 'text'): string {
    if (!field) return '';
    
    // Azure returns field objects with value and confidence
    if (typeof field === 'object' && field.value !== undefined) {
      const value = String(field.value || '');
      const confidence = field.confidence || 0;
      
      // Different confidence thresholds for different field types
      const minConfidence = this.getMinConfidenceForFieldType(fieldType);
      
      if (confidence < minConfidence) {
        logger.warn('Low confidence field ignored:', { 
          value, 
          confidence, 
          fieldType,
          minRequired: minConfidence
        });
        return '';
      }
      
      // Additional validation based on field type
      if (!this.validateFieldValue(value, fieldType)) {
        logger.warn('Field value failed validation:', { value, fieldType });
        return '';
      }
      
      return value;
    }
    
    return String(field || '');
  }

  /**
   * Get minimum confidence threshold for different field types
   */
  private getMinConfidenceForFieldType(fieldType?: string): number {
    switch (fieldType) {
      case 'name': return 0.7; // Higher threshold for names
      case 'date': return 0.8; // Highest threshold for dates
      case 'address': return 0.6; // Medium threshold for addresses
      default: return 0.5; // Default threshold
    }
  }

  /**
   * Validate field values based on their type
   */
  private validateFieldValue(value: string, fieldType?: string): boolean {
    if (!value || value.trim().length === 0) return false;
    
    switch (fieldType) {
      case 'name':
        // Names should be alphabetic with spaces, hyphens, apostrophes
        return /^[A-Za-z\s\-']{2,50}$/.test(value.trim());
      
      case 'date':
        // Dates should be in a recognizable format
        return !isNaN(Date.parse(value)) || /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(value);
      
      case 'address':
        // Addresses should contain at least one number
        return /\d/.test(value) && value.length >= 5;
      
      default:
        return true; // No specific validation for other types
    }
  }

  /**
   * Build address string from Azure address components
   */
  private buildAddress(fields: any): string {
    const addressComponents = [];
    
    // Try to get structured address
    if (fields.Address?.value) {
      const addr = fields.Address.value;
      if (addr.streetAddress) addressComponents.push(addr.streetAddress);
      if (addr.unit) addressComponents.push(`Unit ${addr.unit}`);
    }
    
    // Fallback to individual address fields with multiple possible field names
    if (addressComponents.length === 0) {
      const streetAddress = this.extractFieldValue(fields.StreetAddress) || 
                           this.extractFieldValue(fields.Address) ||
                           this.extractFieldValue(fields.AddressLine1) ||
                           this.extractFieldValue(fields.Street);
      
      if (streetAddress) {
        addressComponents.push(streetAddress);
      }
      
      const unit = this.extractFieldValue(fields.Unit) || 
                   this.extractFieldValue(fields.Apartment) ||
                   this.extractFieldValue(fields.Suite);
      
      if (unit) {
        addressComponents.push(`Unit ${unit}`);
      }
    }
    
    return addressComponents.join(' ').trim();
  }

  /**
   * Map Azure document type to our format
   */
  private mapDocumentType(azureType: string): 'DRIVERS_LICENSE' | 'STATE_ID' {
    if (!azureType) return 'DRIVERS_LICENSE'; // Default
    
    const type = azureType.toLowerCase();
    if (type.includes('driver') || type.includes('license')) {
      return 'DRIVERS_LICENSE';
    }
    return 'STATE_ID';
  }

  /**
   * Format date from Azure response
   */
  private formatDate(dateValue: any): string {
    if (!dateValue) return '';
    
    try {
      // Azure returns dates in various formats
      const date = new Date(dateValue);
      if (isNaN(date.getTime())) return '';
      
      // Return in YYYY-MM-DD format
      return date.toISOString().split('T')[0];
    } catch (error) {
      logger.warn('Date formatting error:', { dateValue, error });
      return '';
    }
  }

  /**
   * Preprocess image for better OCR accuracy
   */
  private async preprocessImage(imageBuffer: Buffer, originalFilename?: string): Promise<Buffer> {
    try {
      logger.info('Starting image preprocessing...');
      
      // Step 1: Convert unsupported formats (HEIC, HEIF) to JPEG
      const conversionResult = await ImageConversionService.convertToJpeg(imageBuffer, originalFilename);
      
      if (conversionResult.wasConverted) {
        logger.info('Image format converted:', {
          from: conversionResult.originalFormat,
          to: conversionResult.finalFormat,
          originalSize: imageBuffer.length,
          convertedSize: conversionResult.buffer.length
        });
      }
      
      // Step 2: Future enhancements can be added here:
      // - Contrast adjustment
      // - Noise reduction  
      // - Rotation correction
      // - Resolution enhancement
      
      logger.debug('Image preprocessing completed');
      return conversionResult.buffer;
      
    } catch (error) {
      logger.warn('Image preprocessing failed, using original:', error);
      return imageBuffer;
    }
  }

  /**
   * Use custom model if available, fallback to prebuilt
   */
  async processWithCustomModel(imageBuffer: Buffer, customModelId?: string, originalFilename?: string): Promise<{
    extractedData: ExtractedIDData;
    confidence: number;
    rawResponse: any;
  }> {
    const modelId = customModelId || this.modelId;
    
    try {
      logger.info('Processing with model:', { modelId });
      
      const processedBuffer = await this.preprocessImage(imageBuffer, originalFilename);
      
      const poller = await this.client.beginAnalyzeDocument(
        modelId,
        processedBuffer
      );

      const result = await poller.pollUntilDone();
      
      if (!result.documents || result.documents.length === 0) {
        throw new Error('No ID document detected in image');
      }

      const document = result.documents[0];
      const extractedData = this.mapAzureFieldsToExtractedData(document.fields || {});
      
      return {
        extractedData,
        confidence: document.confidence || 0,
        rawResponse: result
      };

    } catch (error) {
      if (customModelId) {
        logger.warn('Custom model failed, trying prebuilt model:', error);
        return this.processIDDocument(imageBuffer, originalFilename);
      }
      throw error;
    }
  }

  /**
   * Poll with retry logic for better reliability
   */
  private async pollWithRetry(poller: any, maxRetries: number = 3): Promise<any> {
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        logger.debug(`Processing attempt ${attempt}/${maxRetries}`);
        return await poller.pollUntilDone();
      } catch (error) {
        lastError = error;
        logger.warn(`Processing attempt ${attempt} failed:`, error);
        
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          logger.info(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError;
  }
}