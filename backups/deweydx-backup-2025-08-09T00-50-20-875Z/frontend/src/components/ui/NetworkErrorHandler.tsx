import React, { useState, useCallback } from 'react';
import ErrorMessage from './ErrorMessage';

interface NetworkErrorHandlerProps {
  error: Error | null;
  onRetry: () => void;
  maxRetries?: number;
  retryInterval?: number; // in milliseconds
  children: React.ReactNode;
}

/**
 * NetworkErrorHandler component that provides retry functionality for network errors
 */
const NetworkErrorHandler: React.FC<NetworkErrorHandlerProps> = ({
  error,
  onRetry,
  maxRetries = 3,
  retryInterval = 3000,
  children,
}) => {
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryTimeLeft, setRetryTimeLeft] = useState(0);

  // Handle retry with exponential backoff
  const handleRetry = useCallback(() => {
    if (retryCount >= maxRetries || isRetrying) return;
    
    setIsRetrying(true);
    
    // Calculate backoff time (exponential with jitter)
    const baseDelay = retryInterval;
    const exponentialDelay = baseDelay * Math.pow(2, retryCount);
    const jitter = Math.random() * 0.5 * exponentialDelay;
    const delay = Math.min(exponentialDelay + jitter, 30000); // Cap at 30 seconds
    
    // Set initial time left
    setRetryTimeLeft(Math.round(delay / 1000));
    
    // Update countdown timer
    const countdownInterval = setInterval(() => {
      setRetryTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(countdownInterval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    
    // Attempt retry after delay
    const timeoutId = setTimeout(() => {
      clearInterval(countdownInterval);
      setRetryCount(prev => prev + 1);
      setIsRetrying(false);
      onRetry();
    }, delay);
    
    // Clean up if component unmounts during retry
    return () => {
      clearTimeout(timeoutId);
      clearInterval(countdownInterval);
    };
  }, [retryCount, maxRetries, isRetrying, retryInterval, onRetry]);

  // If there's no error, render children
  if (!error) {
    return <>{children}</>;
  }

  // Determine if we've reached max retries
  const maxRetriesReached = retryCount >= maxRetries;

  // Format error message based on error type
  let errorMessage = error.message;
  if (error.name === 'TypeError' && error.message.includes('NetworkError')) {
    errorMessage = 'Network error. Please check your connection.';
  } else if (error.name === 'AbortError') {
    errorMessage = 'Request timed out. Please try again.';
  }

  return (
    <div className="p-4">
      <ErrorMessage message={errorMessage} className="mb-4" />
      
      <div className="flex flex-col items-center mt-4">
        {isRetrying ? (
          <div className="text-gray-300">
            Retrying in {retryTimeLeft} seconds...
          </div>
        ) : maxRetriesReached ? (
          <div className="text-gray-300 mb-2">
            Maximum retry attempts reached.
          </div>
        ) : null}
        
        <div className="flex space-x-4 mt-2">
          <button
            onClick={handleRetry}
            disabled={isRetrying || maxRetriesReached}
            className={`px-4 py-2 rounded-md transition-colors ${
              isRetrying || maxRetriesReached
                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            {isRetrying ? 'Retrying...' : 'Retry'}
          </button>
          
          {maxRetriesReached && (
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-md transition-colors"
            >
              Reload Page
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default NetworkErrorHandler;