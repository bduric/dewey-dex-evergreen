/**
 * Custom API error class
 * Used for API errors with status codes and error codes
 */
export class ApiError extends Error {
  code: string;
  statusCode: number;
  details?: any;

  /**
   * Create a new API error
   * @param code Error code
   * @param message Error message
   * @param statusCode HTTP status code
   * @param details Additional error details
   */
  constructor(code: string, message: string, statusCode: number = 500, details?: any) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }

  /**
   * Convert error to JSON format
   * @returns JSON representation of the error
   */
  toJSON() {
    return {
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details
    };
  }
}