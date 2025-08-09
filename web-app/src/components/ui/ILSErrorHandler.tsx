import React from 'react';
import ErrorMessage from './ErrorMessage';

interface ILSErrorHandlerProps {
  error: any;
  onRetry?: () => void;
  className?: string;
}

/**
 * ILSErrorHandler component that displays user-friendly error messages
 * specifically for ILS (Integrated Library System) integration failures
 */
const ILSErrorHandler: React.FC<ILSErrorHandlerProps> = ({
  error,
  onRetry,
  className = '',
}) => {
  // Default error message
  let errorMessage = 'An error occurred while connecting to the library system.';
  let errorDetails = '';
  let errorCode = '';
  
  // Parse error object to extract relevant information
  if (error) {
    // Handle structured API errors
    if (error.error && error.error.code) {
      errorCode = error.error.code;
      
      // Map error codes to user-friendly messages
      switch (errorCode) {
        case 'ILS_CONNECTION_ERROR':
          errorMessage = 'Unable to connect to the library system.';
          errorDetails = 'The library catalog system is currently unavailable. Please try again later.';
          break;
          
        case 'ILS_TIMEOUT_ERROR':
          errorMessage = 'The library system is taking too long to respond.';
          errorDetails = 'This might be due to high traffic or maintenance. Please try again later.';
          break;
          
        case 'ILS_AUTHENTICATION_ERROR':
          errorMessage = 'Authentication with the library system failed.';
          errorDetails = 'Your session may have expired. Please try logging in again.';
          break;
          
        case 'ILS_ITEM_NOT_FOUND':
          errorMessage = 'The requested item was not found in the library system.';
          errorDetails = 'The item may have been removed or its ID may have changed.';
          break;
          
        case 'ILS_AVAILABILITY_ERROR':
          errorMessage = 'Unable to check item availability.';
          errorDetails = 'The availability status could not be determined at this time.';
          break;
          
        case 'ILS_CHECKOUT_ERROR':
          errorMessage = 'Unable to process checkout request.';
          errorDetails = 'There may be an issue with your account or the item status.';
          break;
          
        case 'ILS_HOLD_ERROR':
          errorMessage = 'Unable to place hold on this item.';
          errorDetails = 'There may be an issue with your account or the item status.';
          break;
          
        default:
          // Use error message from API if available
          errorMessage = error.error.message || errorMessage;
          errorDetails = error.error.details?.message || '';
      }
    } else if (typeof error === 'string') {
      // Handle string errors
      errorMessage = error;
    } else if (error instanceof Error) {
      // Handle standard Error objects
      errorMessage = error.message;
    }
  }

  return (
    <div className={`rounded-lg overflow-hidden ${className}`}>
      <div className="bg-red-900 p-4">
        <ErrorMessage message={errorMessage} />
        
        {errorDetails && (
          <p className="mt-2 text-red-200 text-sm">{errorDetails}</p>
        )}
        
        {errorCode && (
          <p className="mt-1 text-red-300 text-xs">Error code: {errorCode}</p>
        )}
      </div>
      
      <div className="bg-gray-900 p-4">
        <div className="text-gray-300 text-sm mb-3">
          <p>You can try the following:</p>
          <ul className="list-disc list-inside mt-1 space-y-1">
            <li>Wait a few minutes and try again</li>
            <li>Check with your library if the system is under maintenance</li>
            <li>Verify your library card is active and in good standing</li>
          </ul>
        </div>
        
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md transition-colors"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
};

export default ILSErrorHandler;