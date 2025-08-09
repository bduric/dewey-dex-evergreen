/**
 * Network utility functions for handling connectivity issues
 */

/**
 * Check if the browser is currently online
 */
export const isOnline = (): boolean => {
  return navigator.onLine;
};

/**
 * Check if a specific URL is reachable
 * @param url URL to check
 * @param timeout Timeout in milliseconds
 */
export const checkEndpointReachable = async (
  url: string = window.location.origin,
  timeout: number = 5000
): Promise<boolean> => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    const response = await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    return response.type === 'opaque' || response.ok;
  } catch (error) {
    return false;
  }
};

/**
 * Calculate exponential backoff time with jitter
 * @param retryCount Current retry attempt number
 * @param baseDelay Base delay in milliseconds
 * @param maxDelay Maximum delay in milliseconds
 */
export const calculateBackoff = (
  retryCount: number,
  baseDelay: number = 1000,
  maxDelay: number = 30000
): number => {
  // Calculate exponential backoff
  const exponentialDelay = baseDelay * Math.pow(2, retryCount);
  
  // Add random jitter (up to 25% of the delay)
  const jitter = Math.random() * 0.25 * exponentialDelay;
  
  // Return the delay, capped at maxDelay
  return Math.min(exponentialDelay + jitter, maxDelay);
};

/**
 * Format error message for display based on error type
 * @param error Error object
 */
export const formatErrorMessage = (error: any): string => {
  // Handle structured API errors
  if (error?.error?.message) {
    return error.error.message;
  }
  
  // Handle Error objects
  if (error instanceof Error) {
    // Network errors
    if (error.name === 'TypeError' && error.message.includes('NetworkError')) {
      return 'Network error. Please check your connection.';
    }
    
    // Timeout errors
    if (error.name === 'AbortError') {
      return 'Request timed out. Please try again.';
    }
    
    return error.message;
  }
  
  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }
  
  // Default error message
  return 'An unexpected error occurred.';
};

/**
 * Categorize error type for appropriate handling
 * @param error Error object
 */
export const categorizeError = (error: any): 'network' | 'timeout' | 'auth' | 'server' | 'client' | 'unknown' => {
  // Network connectivity issues
  if (!navigator.onLine || 
      (error instanceof TypeError && error.message.includes('NetworkError'))) {
    return 'network';
  }
  
  // Request timeout
  if (error?.name === 'AbortError' || error?.error?.code === 'TIMEOUT_ERROR') {
    return 'timeout';
  }
  
  // Authentication errors
  if (error?.status === 401 || error?.error?.code === 'UNAUTHORIZED') {
    return 'auth';
  }
  
  // Server errors (5xx)
  if (error?.status >= 500 || error?.error?.code?.startsWith('SERVER_')) {
    return 'server';
  }
  
  // Client errors (4xx)
  if (error?.status >= 400 || error?.error?.code?.startsWith('CLIENT_')) {
    return 'client';
  }
  
  // Unknown errors
  return 'unknown';
};