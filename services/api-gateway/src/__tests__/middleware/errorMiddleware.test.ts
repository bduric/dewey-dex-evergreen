import { Request, Response, NextFunction } from 'express';
import { errorMiddleware } from '../../middleware/errorMiddleware';
import { ApiError } from '../../utils/ApiError';

describe('Error Middleware Tests', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: jest.Mock;
  
  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis()
    };
    nextFunction = jest.fn();
    
    // Mock console.error to avoid cluttering test output
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  
  afterEach(() => {
    jest.restoreAllMocks();
  });
  
  it('should handle ApiError instances correctly', () => {
    // Create an ApiError
    const apiError = new ApiError('TEST_ERROR', 'Test error message', 400, { detail: 'test detail' });
    
    // Call the middleware
    errorMiddleware(apiError, mockRequest as Request, mockResponse as Response, nextFunction);
    
    // Check that status and json were called with correct values
    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith(expect.objectContaining({
      error: {
        code: 'TEST_ERROR',
        message: 'Test error message',
        details: { detail: 'test detail' }
      }
    }));
    
    // Next should not be called
    expect(nextFunction).not.toHaveBeenCalled();
  });
  
  it('should convert standard Error to ApiError', () => {
    // Create a standard Error
    const error = new Error('Standard error message');
    
    // Call the middleware
    errorMiddleware(error, mockRequest as Request, mockResponse as Response, nextFunction);
    
    // Check that status and json were called with correct values
    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockResponse.json).toHaveBeenCalledWith(expect.objectContaining({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Standard error message'
      }
    }));
    
    // Next should not be called
    expect(nextFunction).not.toHaveBeenCalled();
  });
  
  it('should handle errors without message', () => {
    // Create an error without a message
    const error = new Error();
    error.message = '';
    
    // Call the middleware
    errorMiddleware(error, mockRequest as Request, mockResponse as Response, nextFunction);
    
    // Check that status and json were called with correct values
    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockResponse.json).toHaveBeenCalledWith(expect.objectContaining({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    }));
  });
  
  it('should include timestamp and requestId in response', () => {
    // Create an ApiError
    const apiError = new ApiError('TEST_ERROR', 'Test error message', 400);
    
    // Call the middleware
    errorMiddleware(apiError, mockRequest as Request, mockResponse as Response, nextFunction);
    
    // Check that json was called with timestamp and requestId
    const response = (mockResponse.json as jest.Mock).mock.calls[0][0];
    expect(response).toHaveProperty('timestamp');
    expect(response).toHaveProperty('requestId');
    expect(response.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/); // ISO date format
    expect(response.requestId).toMatch(/^req_/);
  });
});