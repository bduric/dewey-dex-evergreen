import React from 'react';

export interface ErrorInfo {
  type: 'camera' | 'network' | 'upload' | 'ocr' | 'server' | 'unknown';
  title: string;
  message: string;
  canRetry: boolean;
  troubleshootingTips?: string[];
}

interface ErrorDisplayProps {
  error: string;
  onRetry?: () => void;
  onStartOver?: () => void;
  className?: string;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({
  error,
  onRetry,
  onStartOver,
  className = ''
}) => {
  const getErrorInfo = (error: string): ErrorInfo => {
    if (error.includes('Camera access denied') || error.includes('NotAllowedError')) {
      return {
        type: 'camera',
        title: 'Camera Access Denied',
        message: 'Camera permissions are required to take photos of your ID. Please allow camera access and try again.',
        canRetry: true,
        troubleshootingTips: [
          'Click the camera icon in your browser\'s address bar',
          'Select "Allow" for camera permissions',
          'Refresh the page if needed',
          'Check your browser settings for camera permissions'
        ]
      };
    } else if (error.includes('No camera found') || error.includes('NotFoundError')) {
      return {
        type: 'camera',
        title: 'No Camera Found',
        message: 'No camera was detected on your device. Please use the file upload option instead.',
        canRetry: false,
        troubleshootingTips: [
          'Make sure your camera is properly connected',
          'Try refreshing the page',
          'Use the "Upload File" option instead'
        ]
      };
    } else if (error.includes('Camera is already in use') || error.includes('NotReadableError')) {
      return {
        type: 'camera',
        title: 'Camera In Use',
        message: 'Your camera is being used by another application. Please close other apps using the camera and try again.',
        canRetry: true,
        troubleshootingTips: [
          'Close other browser tabs using the camera',
          'Close video calling apps (Zoom, Teams, etc.)',
          'Restart your browser if needed'
        ]
      };
    } else if (error.includes('Network error') || error.includes('timeout') || error.includes('connection')) {
      return {
        type: 'network',
        title: 'Connection Issue',
        message: 'Unable to connect to our servers. Please check your internet connection and try again.',
        canRetry: true,
        troubleshootingTips: [
          'Check your internet connection',
          'Try switching to a different network',
          'Wait a moment and try again',
          'Disable VPN if you\'re using one'
        ]
      };
    } else if (error.includes('File too large') || error.includes('413')) {
      return {
        type: 'upload',
        title: 'File Too Large',
        message: 'The image file is too large. Please use an image smaller than 10MB.',
        canRetry: false,
        troubleshootingTips: [
          'Compress the image using your phone\'s camera settings',
          'Use a different image with lower resolution',
          'Try taking a new photo instead of uploading'
        ]
      };
    } else if (error.includes('Unsupported file format') || error.includes('415')) {
      return {
        type: 'upload',
        title: 'Unsupported Format',
        message: 'Please use a supported image format: JPG, PNG, or HEIC.',
        canRetry: false,
        troubleshootingTips: [
          'Convert your image to JPG or PNG format',
          'Take a new photo with your camera',
          'Use a different image file'
        ]
      };
    } else if (error.includes('OCR') || error.includes('No text detected') || error.includes('processing')) {
      return {
        type: 'ocr',
        title: 'Processing Failed',
        message: 'We couldn\'t extract information from your ID. This might be due to image quality or an unsupported ID format.',
        canRetry: true,
        troubleshootingTips: [
          'Ensure good lighting when taking the photo',
          'Make sure the ID is flat and not bent',
          'Avoid shadows or glare on the ID',
          'Keep the camera steady and focused',
          'Try cleaning your camera lens'
        ]
      };
    } else if (error.includes('Server error') || error.includes('500') || error.includes('503')) {
      return {
        type: 'server',
        title: 'Server Error',
        message: 'Our servers are experiencing issues. Please try again in a few moments.',
        canRetry: true,
        troubleshootingTips: [
          'Wait a few minutes and try again',
          'Check our status page for known issues',
          'Contact support if the problem persists'
        ]
      };
    } else if (error.includes('quota') || error.includes('limit')) {
      return {
        type: 'server',
        title: 'Service Temporarily Unavailable',
        message: 'We\'ve reached our processing limit. Please try again later.',
        canRetry: false,
        troubleshootingTips: [
          'Try again in a few hours',
          'Contact support for assistance',
          'Consider trying during off-peak hours'
        ]
      };
    } else {
      return {
        type: 'unknown',
        title: 'Processing Error',
        message: error || 'An unexpected error occurred while processing your ID.',
        canRetry: true,
        troubleshootingTips: [
          'Try refreshing the page',
          'Clear your browser cache',
          'Try using a different browser',
          'Contact support if the problem persists'
        ]
      };
    }
  };

  const errorInfo = getErrorInfo(error);

  const getErrorIcon = () => {
    switch (errorInfo.type) {
      case 'camera':
        return (
          <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6" />
          </svg>
        );
      case 'network':
        return (
          <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6" />
          </svg>
        );
      case 'upload':
        return (
          <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 12l2 2 4-4" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6" />
          </svg>
        );
      case 'ocr':
        return (
          <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6" />
          </svg>
        );
      case 'server':
        return (
          <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6" />
          </svg>
        );
      default:
        return (
          <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        );
    }
  };

  return (
    <div className={`bg-red-50 border border-red-200 rounded-lg p-6 text-center ${className}`}>
      <div className="flex justify-center mb-4">
        {getErrorIcon()}
      </div>
      
      <h3 className="text-lg font-semibold text-red-800 mb-2">{errorInfo.title}</h3>
      <p className="text-red-700 mb-6">{errorInfo.message}</p>
      
      {/* Troubleshooting Tips */}
      {errorInfo.troubleshootingTips && errorInfo.troubleshootingTips.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6 text-left">
          <h4 className="text-sm font-semibold text-yellow-800 mb-2 flex items-center">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Troubleshooting Tips:
          </h4>
          <ul className="text-sm text-yellow-700 space-y-1">
            {errorInfo.troubleshootingTips.map((tip, index) => (
              <li key={index} className="flex items-start space-x-1">
                <span className="text-yellow-600 mt-0.5">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* Action Buttons */}
      <div className="flex space-x-3 justify-center">
        {errorInfo.canRetry && onRetry && (
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
          >
            {errorInfo.type === 'network' ? 'Retry Upload' : 'Try Again'}
          </button>
        )}
        {onStartOver && (
          <button
            onClick={onStartOver}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
          >
            {errorInfo.canRetry ? 'Use Different Image' : 'Start Over'}
          </button>
        )}
      </div>
    </div>
  );
};