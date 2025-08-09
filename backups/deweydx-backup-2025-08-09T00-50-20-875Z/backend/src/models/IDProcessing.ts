import { 
  IDProcessingLog, 
  ProcessingStatus, 
  ExtractedIDData,
  DocumentType 
} from '../../../shared/src/types/idProcessing';

/**
 * ID Processing model class
 * Handles validation and operations for ID processing logs
 */
export class IDProcessing {
  id: string;
  userId: string;
  imageUrl: string;
  ocrRawText?: string;
  extractedData?: ExtractedIDData;
  confidenceScore?: number;
  processingTimeMs?: number;
  status: ProcessingStatus;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;

  /**
   * Create a new IDProcessing instance
   * @param data ID processing log data
   */
  constructor(data: Partial<IDProcessingLog>) {
    this.id = data.id || '';
    this.userId = data.userId || '';
    this.imageUrl = data.imageUrl || '';
    this.ocrRawText = data.ocrRawText;
    this.extractedData = data.extractedData;
    this.confidenceScore = data.confidenceScore;
    this.processingTimeMs = data.processingTimeMs;
    this.status = data.status || 'PENDING';
    this.errorMessage = data.errorMessage;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  /**
   * Validate ID processing log data
   * @param data ID processing log data to validate
   * @returns Array of error messages, empty if valid
   */
  static validate(data: Partial<IDProcessingLog>): string[] {
    const errors: string[] = [];

    // Check required fields
    if (!data.userId) {
      errors.push('User ID is required');
    }

    if (!data.imageUrl) {
      errors.push('Image URL is required');
    } else if (!IDProcessing.isValidImageUrl(data.imageUrl)) {
      errors.push('Image URL format is invalid');
    }

    if (data.status && !IDProcessing.isValidStatus(data.status)) {
      errors.push('Invalid processing status');
    }

    if (data.confidenceScore !== undefined && !IDProcessing.isValidConfidenceScore(data.confidenceScore)) {
      errors.push('Confidence score must be between 0 and 100');
    }

    if (data.processingTimeMs !== undefined && data.processingTimeMs < 0) {
      errors.push('Processing time cannot be negative');
    }

    return errors;
  }

  /**
   * Validate image URL format
   * @param imageUrl Image URL to validate
   * @returns True if valid, false otherwise
   */
  static isValidImageUrl(imageUrl: string): boolean {
    try {
      const url = new URL(imageUrl);
      return ['http:', 'https:'].includes(url.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Validate processing status
   * @param status Processing status to validate
   * @returns True if valid, false otherwise
   */
  static isValidStatus(status: string): status is ProcessingStatus {
    return ['PENDING', 'SUCCESS', 'FAILED', 'RETRY'].includes(status);
  }

  /**
   * Validate confidence score
   * @param score Confidence score to validate
   * @returns True if valid, false otherwise
   */
  static isValidConfidenceScore(score: number): boolean {
    return score >= 0 && score <= 100;
  }

  /**
   * Validate document type
   * @param documentType Document type to validate
   * @returns True if valid, false otherwise
   */
  static isValidDocumentType(documentType: string): documentType is DocumentType {
    return ['DRIVERS_LICENSE', 'STATE_ID'].includes(documentType);
  }

  /**
   * Create a processing log entry for a new upload
   * @param userId User ID
   * @param imageUrl Image URL
   * @returns New IDProcessing instance
   */
  static createForUpload(userId: string, imageUrl: string): IDProcessing {
    return new IDProcessing({
      userId,
      imageUrl,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date()
    });
  }

  /**
   * Update processing log with OCR results
   * @param ocrRawText Raw OCR text
   * @param extractedData Extracted structured data
   * @param confidenceScore Confidence score
   * @param processingTimeMs Processing time in milliseconds
   * @returns Updated IDProcessing instance
   */
  updateWithResults(
    ocrRawText: string,
    extractedData: ExtractedIDData,
    confidenceScore: number,
    processingTimeMs: number
  ): IDProcessing {
    this.ocrRawText = ocrRawText;
    this.extractedData = extractedData;
    this.confidenceScore = confidenceScore;
    this.processingTimeMs = processingTimeMs;
    this.status = 'SUCCESS';
    this.updatedAt = new Date();
    return this;
  }

  /**
   * Update processing log with error
   * @param errorMessage Error message
   * @param processingTimeMs Processing time in milliseconds
   * @returns Updated IDProcessing instance
   */
  updateWithError(errorMessage: string, processingTimeMs?: number): IDProcessing {
    this.errorMessage = errorMessage;
    this.status = 'FAILED';
    if (processingTimeMs !== undefined) {
      this.processingTimeMs = processingTimeMs;
    }
    this.updatedAt = new Date();
    return this;
  }

  /**
   * Mark for retry
   * @param errorMessage Optional error message
   * @returns Updated IDProcessing instance
   */
  markForRetry(errorMessage?: string): IDProcessing {
    this.status = 'RETRY';
    if (errorMessage) {
      this.errorMessage = errorMessage;
    }
    this.updatedAt = new Date();
    return this;
  }

  /**
   * Convert to plain object for database storage
   * @returns Plain object representation
   */
  toPlainObject(): Omit<IDProcessingLog, 'id'> {
    return {
      userId: this.userId,
      imageUrl: this.imageUrl,
      ocrRawText: this.ocrRawText,
      extractedData: this.extractedData,
      confidenceScore: this.confidenceScore,
      processingTimeMs: this.processingTimeMs,
      status: this.status,
      errorMessage: this.errorMessage,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}