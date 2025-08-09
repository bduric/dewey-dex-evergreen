import React, { useState, useEffect } from 'react';

interface LoadingIndicatorProps {
  type: 'upload' | 'processing' | 'analyzing' | 'success' | 'error';
  progress?: number;
  estimatedTime?: number;
  currentStep?: string;
  className?: string;
  message?: string;
  onRetry?: () => void;
  onCancel?: () => void;
  showCancel?: boolean;
}

interface ProcessingStep {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  active: boolean;
  estimatedDuration: number; // in seconds
}

export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  type,
  progress = 0,
  estimatedTime,
  currentStep,
  className = '',
  message,
  onRetry,
  onCancel,
  showCancel = false
}) => {
  const [elapsedTime, setElapsedTime] = useState(0);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Define processing steps for OCR
  const processingSteps: ProcessingStep[] = [
    {
      id: 'upload',
      label: 'Uploading image',
      description: 'Securely transferring your ID image',
      completed: false,
      active: false,
      estimatedDuration: 3
    },
    {
      id: 'quality',
      label: 'Analyzing image quality',
      description: 'Checking image clarity and readability',
      completed: false,
      active: false,
      estimatedDuration: 2
    },
    {
      id: 'ocr',
      label: 'Extracting text using OCR',
      description: 'Reading text from your ID document',
      completed: false,
      active: false,
      estimatedDuration: 8
    },
    {
      id: 'parsing',
      label: 'Parsing personal information',
      description: 'Organizing extracted data into fields',
      completed: false,
      active: false,
      estimatedDuration: 3
    },
    {
      id: 'validation',
      label: 'Validating extracted data',
      description: 'Ensuring data accuracy and completeness',
      completed: false,
      active: false,
      estimatedDuration: 2
    }
  ];

  // Update elapsed time
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedTime(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Auto-advance processing steps based on elapsed time
  useEffect(() => {
    if (type === 'processing') {
      let totalTime = 0;
      let newStepIndex = 0;

      for (let i = 0; i < processingSteps.length; i++) {
        totalTime += processingSteps[i].estimatedDuration;
        if (elapsedTime < totalTime) {
          newStepIndex = i;
          break;
        }
        if (i === processingSteps.length - 1) {
          newStepIndex = i;
        }
      }

      setCurrentStepIndex(newStepIndex);
    }
  }, [elapsedTime, type]);

  const formatTime = (seconds: number): string => {
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  const getEstimatedTimeRemaining = (): number => {
    if (estimatedTime) return Math.max(0, estimatedTime - elapsedTime);
    
    // Calculate based on current step
    const totalEstimated = processingSteps.reduce((sum, step) => sum + step.estimatedDuration, 0);
    const completedTime = processingSteps
      .slice(0, currentStepIndex)
      .reduce((sum, step) => sum + step.estimatedDuration, 0);
    
    return Math.max(0, totalEstimated - completedTime - elapsedTime);
  };

  const renderUploadProgress = () => (
    <div className="space-y-4">
      <div className="flex justify-center mb-6">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-blue-200 rounded-full">
            <div 
              className="w-16 h-16 border-4 border-blue-600 rounded-full border-t-transparent animate-spin absolute top-0 left-0"
              style={{
                animationDuration: '1s'
              }}
            />
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>
        </div>
      </div>

      <div className="text-center">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Uploading Your ID</h3>
        <p className="text-gray-600 mb-4">Please wait while we securely upload your image...</p>
      </div>

      {progress > 0 && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-gray-600">
            <span>Upload Progress</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="text-center text-sm text-gray-500">
        <p>Elapsed: {formatTime(elapsedTime)}</p>
      </div>

      {/* Cancel Button for Upload */}
      {showCancel && onCancel && (
        <div className="text-center">
          <button
            onClick={onCancel}
            className="text-sm text-gray-600 hover:text-gray-800 underline"
          >
            Cancel Upload
          </button>
        </div>
      )}
    </div>
  );

  const renderProcessingSteps = () => {
    const stepsWithStatus = processingSteps.map((step, index) => ({
      ...step,
      completed: index < currentStepIndex,
      active: index === currentStepIndex
    }));

    return (
      <div className="space-y-6">
        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Processing Your ID</h3>
          <p className="text-gray-600">We're extracting information from your ID. This may take a moment...</p>
        </div>

        {/* Main Processing Animation */}
        <div className="flex justify-center mb-6">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-blue-200 rounded-full animate-spin border-t-blue-600"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Processing Steps */}
        <div className="space-y-3">
          {stepsWithStatus.map((step, index) => (
            <div key={step.id} className="flex items-center text-sm">
              <div className="flex-shrink-0 mr-3">
                {step.completed ? (
                  <div className="w-5 h-5 bg-green-600 rounded-full flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                ) : step.active ? (
                  <div className="w-5 h-5 border-2 border-blue-600 rounded-full flex items-center justify-center">
                    <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></div>
                  </div>
                ) : (
                  <div className="w-5 h-5 border-2 border-gray-300 rounded-full"></div>
                )}
              </div>
              <div className="flex-1">
                <div className={`font-medium ${
                  step.completed ? 'text-green-700' : 
                  step.active ? 'text-blue-700' : 'text-gray-500'
                }`}>
                  {step.label}
                </div>
                <div className={`text-xs ${
                  step.completed ? 'text-green-600' : 
                  step.active ? 'text-blue-600' : 'text-gray-400'
                }`}>
                  {step.description}
                </div>
              </div>
              {step.active && (
                <div className="flex-shrink-0 ml-2">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Time Information */}
        <div className="bg-blue-50 rounded-lg p-4">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-4">
              <div>
                <span className="text-blue-800 font-medium">Elapsed Time</span>
                <div className="text-blue-600">{formatTime(elapsedTime)}</div>
              </div>
              <div>
                <span className="text-blue-800 font-medium">Estimated Remaining</span>
                <div className="text-blue-600">{formatTime(getEstimatedTimeRemaining())}</div>
              </div>
            </div>
          </div>
          <div className="mt-3 text-xs text-blue-700">
            Processing time depends on image quality and server load
          </div>
        </div>

        {/* Cancel Button */}
        {showCancel && onCancel && (
          <div className="text-center">
            <button
              onClick={onCancel}
              className="text-sm text-gray-600 hover:text-gray-800 underline"
            >
              Cancel Processing
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderAnalyzing = () => (
    <div className="space-y-4">
      <div className="flex justify-center mb-6">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-green-200 rounded-full animate-pulse">
            <div className="absolute inset-0 flex items-center justify-center">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v6a2 2 0 002 2h2m0-8V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10M7 7v8a2 2 0 002 2h8a2 2 0 002-2V7" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Analyzing Image Quality</h3>
        <p className="text-gray-600 mb-4">Checking if your ID image is suitable for processing...</p>
      </div>

      <div className="text-center text-sm text-gray-500">
        <p>This usually takes just a few seconds</p>
      </div>
    </div>
  );

  const renderSuccess = () => (
    <div className="space-y-4">
      <div className="flex justify-center mb-6">
        <div className="relative">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
      </div>

      <div className="text-center">
        <h3 className="text-lg font-semibold text-green-800 mb-2">Processing Complete!</h3>
        <p className="text-green-700 mb-4">
          {message || 'Your ID has been successfully processed and information extracted.'}
        </p>
      </div>

      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <div className="flex items-center">
          <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm text-green-800">
            Processing completed in {formatTime(elapsedTime)}
          </p>
        </div>
      </div>
    </div>
  );

  const renderError = () => (
    <div className="space-y-4">
      <div className="flex justify-center mb-6">
        <div className="relative">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
        </div>
      </div>

      <div className="text-center">
        <h3 className="text-lg font-semibold text-red-800 mb-2">Processing Failed</h3>
        <p className="text-red-700 mb-4">
          {message || 'An error occurred while processing your ID. Please try again.'}
        </p>
      </div>

      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center">
          <svg className="w-5 h-5 text-red-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm text-red-800">
            Processing failed after {formatTime(elapsedTime)}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-3 justify-center">
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
          >
            Try Again
          </button>
        )}
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className={`max-w-md mx-auto ${className}`}>
      {type === 'upload' && renderUploadProgress()}
      {type === 'processing' && renderProcessingSteps()}
      {type === 'analyzing' && renderAnalyzing()}
      {type === 'success' && renderSuccess()}
      {type === 'error' && renderError()}
    </div>
  );
};