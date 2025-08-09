/**
 * Custom error classes for OCR processing
 */

export class OCRError extends Error {
  public readonly code: string;
  public readonly isRetryable: boolean;
  public readonly details?: any;

  constructor(message: string, code: string, isRetryable: boolean = false, details?: any) {
    super(message);
    this.name = 'OCRError';
    this.code = code;
    this.isRetryable = isRetryable;
    this.details = details;
    
    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, OCRError);
    }
  }
}

export class OCRServiceUnavailableError extends OCRError {
  constructor(message: string = 'OCR service is temporarily unavailable', details?: any) {
    super(message, 'OCR_SERVICE_UNAVAILABLE', true, details);
    this.name = 'OCRServiceUnavailableError';
  }
}

export class OCRQuotaExceededError extends OCRError {
  constructor(message: string = 'OCR service quota exceeded', details?: any) {
    super(message, 'OCR_QUOTA_EXCEEDED', false, details);
    this.name = 'OCRQuotaExceededError';
  }
}

export class OCRInvalidImageError extends OCRError {
  constructor(message: string = 'Invalid image format or corrupted image', details?: any) {
    super(message, 'OCR_INVALID_IMAGE', false, details);
    this.name = 'OCRInvalidImageError';
  }
}

export class OCRNoTextDetectedError extends OCRError {
  constructor(message: string = 'No text detected in image', details?: any) {
    super(message, 'OCR_NO_TEXT_DETECTED', false, details);
    this.name = 'OCRNoTextDetectedError';
  }
}

export class OCRAuthenticationError extends OCRError {
  constructor(message: string = 'OCR service authentication failed', details?: any) {
    super(message, 'OCR_AUTHENTICATION_ERROR', false, details);
    this.name = 'OCRAuthenticationError';
  }
}

export class OCRConfigurationError extends OCRError {
  constructor(message: string = 'OCR service configuration error', details?: any) {
    super(message, 'OCR_CONFIGURATION_ERROR', false, details);
    this.name = 'OCRConfigurationError';
  }
}

// Google Vision error handling removed - now using Azure Form Recognizer

/**
 * Check if an error is an OCR-related error
 */
export function isOCRError(error: any): error is OCRError {
  return error instanceof OCRError;
}

/**
 * Get user-friendly error message for OCR errors
 */
export function getOCRErrorMessage(error: OCRError): string {
  switch (error.code) {
    case 'OCR_SERVICE_UNAVAILABLE':
      return 'The ID processing service is temporarily unavailable. Please try again in a few minutes.';
    
    case 'OCR_QUOTA_EXCEEDED':
      return 'We\'ve reached our daily limit for ID processing. Please try again tomorrow.';
    
    case 'OCR_INVALID_IMAGE':
      return 'The image format is not supported or the image is corrupted. Please try uploading a different image.';
    
    case 'OCR_NO_TEXT_DETECTED':
      return 'We couldn\'t detect any text in your ID image. Please ensure the image is clear and try again.';
    
    case 'OCR_AUTHENTICATION_ERROR':
      return 'There was a problem with our ID processing service. Please contact support.';
    
    case 'OCR_CONFIGURATION_ERROR':
      return 'Our ID processing service is not properly configured. Please contact support.';
    
    default:
      return 'An error occurred while processing your ID. Please try again or contact support if the problem persists.';
  }
}