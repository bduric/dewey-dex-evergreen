import { formatErrorMessage, categorizeError, calculateBackoff } from '../networkUtils';

describe('networkUtils', () => {
  describe('formatErrorMessage', () => {
    test('should format API error object', () => {
      const error = {
        error: {
          message: 'API error message'
        }
      };
      
      expect(formatErrorMessage(error)).toBe('API error message');
    });
    
    test('should format Error object', () => {
      const error = new Error('Error object message');
      
      expect(formatErrorMessage(error)).toBe('Error object message');
    });
    
    test('should format network error', () => {
      const error = new TypeError('NetworkError when attempting to fetch resource');
      
      expect(formatErrorMessage(error)).toBe('Network error. Please check your connection.');
    });
    
    test('should format timeout error', () => {
      const error = new Error('Request timed out');
      error.name = 'AbortError';
      
      expect(formatErrorMessage(error)).toBe('Request timed out. Please try again.');
    });
    
    test('should format string error', () => {
      expect(formatErrorMessage('String error message')).toBe('String error message');
    });
    
    test('should provide default message for unknown error', () => {
      expect(formatErrorMessage(null)).toBe('An unexpected error occurred.');
      expect(formatErrorMessage(undefined)).toBe('An unexpected error occurred.');
      expect(formatErrorMessage({})).toBe('An unexpected error occurred.');
    });
  });
  
  describe('categorizeError', () => {
    test('should categorize network errors', () => {
      const error = new TypeError('NetworkError when attempting to fetch resource');
      
      expect(categorizeError(error)).toBe('network');
    });
    
    test('should categorize timeout errors', () => {
      const error = { name: 'AbortError' };
      
      expect(categorizeError(error)).toBe('timeout');
      
      const errorWithCode = { error: { code: 'TIMEOUT_ERROR' } };
      
      expect(categorizeError(errorWithCode)).toBe('timeout');
    });
    
    test('should categorize authentication errors', () => {
      const error = { status: 401 };
      
      expect(categorizeError(error)).toBe('auth');
      
      const errorWithCode = { error: { code: 'UNAUTHORIZED' } };
      
      expect(categorizeError(errorWithCode)).toBe('auth');
    });
    
    test('should categorize server errors', () => {
      const error = { status: 500 };
      
      expect(categorizeError(error)).toBe('server');
      
      const errorWithCode = { error: { code: 'SERVER_ERROR' } };
      
      expect(categorizeError(errorWithCode)).toBe('server');
    });
    
    test('should categorize client errors', () => {
      const error = { status: 400 };
      
      expect(categorizeError(error)).toBe('client');
      
      const errorWithCode = { error: { code: 'CLIENT_ERROR' } };
      
      expect(categorizeError(errorWithCode)).toBe('client');
    });
    
    test('should categorize unknown errors', () => {
      expect(categorizeError({})).toBe('unknown');
      expect(categorizeError(null)).toBe('unknown');
      expect(categorizeError(undefined)).toBe('unknown');
    });
  });
  
  describe('calculateBackoff', () => {
    test('should calculate exponential backoff with jitter', () => {
      // Mock Math.random to return a fixed value for testing
      const originalRandom = Math.random;
      Math.random = jest.fn().mockReturnValue(0.5);
      
      // First retry (2^0 * 1000 = 1000ms base, plus jitter)
      const backoff1 = calculateBackoff(0, 1000);
      expect(backoff1).toBeGreaterThanOrEqual(1000);
      expect(backoff1).toBeLessThanOrEqual(1250); // 1000 + (1000 * 0.25)
      
      // Second retry (2^1 * 1000 = 2000ms base, plus jitter)
      const backoff2 = calculateBackoff(1, 1000);
      expect(backoff2).toBeGreaterThanOrEqual(2000);
      expect(backoff2).toBeLessThanOrEqual(2500); // 2000 + (2000 * 0.25)
      
      // Third retry (2^2 * 1000 = 4000ms base, plus jitter)
      const backoff3 = calculateBackoff(2, 1000);
      expect(backoff3).toBeGreaterThanOrEqual(4000);
      expect(backoff3).toBeLessThanOrEqual(5000); // 4000 + (4000 * 0.25)
      
      // Restore original Math.random
      Math.random = originalRandom;
    });
    
    test('should respect maximum delay', () => {
      // Set a low max delay to test capping
      const maxDelay = 5000;
      
      // High retry count that would exceed max delay
      // 2^5 * 1000 = 32000ms, which exceeds maxDelay
      const backoff = calculateBackoff(5, 1000, maxDelay);
      
      expect(backoff).toBe(maxDelay);
    });
  });
});