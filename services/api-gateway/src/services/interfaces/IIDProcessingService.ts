import { IDProcessingRequest, IDProcessingResult } from '@shared/types/idProcessing';

/**
 * Interface for ID processing service
 * Handles ID image upload, OCR processing, and data extraction
 */
export interface IIDProcessingService {
  /**
   * Process an ID image through OCR and extract data
   * @param request ID processing request with image data
   * @returns Promise resolving to processing result
   */
  processIDImage(request: IDProcessingRequest): Promise<IDProcessingResult>;
}