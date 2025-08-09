import React, { useState, useCallback, useEffect } from 'react';
import { IDUploadProps, IDUploadState, ExtractedIDData } from '../../../../../shared/src/types/idProcessing';
import { CameraCapture } from './CameraCapture';
import { FileUpload } from './FileUpload';
import { ImagePreview } from './ImagePreview';
import { ErrorDisplay } from './ErrorDisplay';
import { LoadingIndicator } from './LoadingIndicator';

export const IDUploadComponent: React.FC<IDUploadProps> = ({ onDataExtracted, onError }) => {
  const [state, setState] = useState<IDUploadState>({
    step: 'SELECT_METHOD',
    isProcessing: false
  });

  const [uploadProgress, setUploadProgress] = useState(0);
  const [editableData, setEditableData] = useState<ExtractedIDData | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Handle method selection
  const handleMethodSelection = useCallback((method: 'camera' | 'upload') => {
    setState(prev => ({
      ...prev,
      step: method === 'camera' ? 'CAMERA_CAPTURE' : 'FILE_UPLOAD',
      error: undefined
    }));
  }, []);

  // Handle camera capture
  const handleCameraCapture = useCallback((imageBlob: Blob) => {
    setState(prev => ({
      ...prev,
      step: 'PREVIEW',
      imageBlob,
      error: undefined
    }));
  }, []);

  // Handle file selection
  const handleFileSelected = useCallback((file: File, encryptedData?: any) => {
    console.log('File selected for preview:', file.name, file.type, file.size);
    const blob = new Blob([file], { type: file.type });
    setState(prev => ({
      ...prev,
      step: 'PREVIEW',
      imageBlob: blob,
      error: undefined
    }));
  }, []);

  // Handle image confirmation from preview
  const handleImageConfirm = useCallback(() => {
    if (!state.imageBlob) {
      onError('No image selected');
      return;
    }

    setState(prev => ({
      ...prev,
      step: 'PROCESSING',
      isProcessing: true,
      error: undefined
    }));

    // Start OCR processing
    processImage(state.imageBlob);
  }, [state.imageBlob, onError]);

  // Handle retake from preview
  const handleRetake = useCallback(() => {
    setState(prev => ({
      ...prev,
      step: 'SELECT_METHOD',
      imageBlob: undefined,
      error: undefined
    }));
  }, []);

  // Handle cancel from camera
  const handleCameraCancel = useCallback(() => {
    setState(prev => ({
      ...prev,
      step: 'SELECT_METHOD',
      error: undefined
    }));
  }, []);

  // Handle file upload error
  const handleFileUploadError = useCallback((error: string) => {
    setState(prev => ({
      ...prev,
      error
    }));
    onError(error);
  }, [onError]);

  // Process image through OCR
  const processImage = useCallback(async (imageBlob: Blob) => {
    let timeoutId: number;
    let processingStartTime: number;
    
    try {
      setUploadProgress(0);
      processingStartTime = Date.now();
      
      // Create form data
      const formData = new FormData();
      formData.append('idImage', imageBlob, 'id-image.jpg');

      // Upload with progress tracking
      const xhr = new XMLHttpRequest();
      
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const progress = Math.min((event.loaded / event.total) * 90, 90); // Reserve 10% for processing
          setUploadProgress(progress);
        }
      });

      // Simulate processing progress after upload completes
      xhr.addEventListener('loadstart', () => {
        setUploadProgress(0);
      });

      xhr.addEventListener('loadend', () => {
        if (xhr.status === 200) {
          // Start simulating processing progress
          let processingProgress = 90;
          const processingInterval = setInterval(() => {
            processingProgress = Math.min(processingProgress + 2, 98);
            setUploadProgress(processingProgress);
            
            if (processingProgress >= 98) {
              clearInterval(processingInterval);
            }
          }, 500);
          
          // Clear the interval when processing completes
          setTimeout(() => {
            clearInterval(processingInterval);
            setUploadProgress(100);
          }, 5000);
        }
      });

      const uploadPromise = new Promise<any>((resolve, reject) => {
        xhr.onload = () => {
          if (xhr.status === 200) {
            try {
              const response = JSON.parse(xhr.responseText);
              resolve(response);
            } catch (e) {
              reject(new Error('Invalid response format from server'));
            }
          } else if (xhr.status === 413) {
            reject(new Error('File too large. Please use a smaller image.'));
          } else if (xhr.status === 415) {
            reject(new Error('Unsupported file format. Please use JPG, PNG, or HEIC.'));
          } else if (xhr.status === 408) {
            reject(new Error('Processing timeout - the operation took too long'));
          } else if (xhr.status === 422) {
            try {
              const errorResponse = JSON.parse(xhr.responseText);
              reject(new Error(errorResponse.error?.message || 'OCR processing failed'));
            } catch (e) {
              reject(new Error('OCR processing failed'));
            }
          } else if (xhr.status === 429) {
            reject(new Error('quota exceeded - please try again later'));
          } else if (xhr.status === 503) {
            reject(new Error('Server temporarily unavailable - please try again in a few minutes'));
          } else if (xhr.status >= 500) {
            reject(new Error('Server error. Please try again later.'));
          } else if (xhr.status === 0) {
            reject(new Error('Network error - please check your internet connection'));
          } else {
            try {
              const errorResponse = JSON.parse(xhr.responseText);
              reject(new Error(errorResponse.error?.message || `Upload failed with status ${xhr.status}`));
            } catch (e) {
              reject(new Error(`Upload failed with status ${xhr.status}`));
            }
          }
        };

        xhr.onerror = () => {
          if (xhr.status === 0) {
            reject(new Error('Network error - please check your internet connection'));
          } else {
            reject(new Error('Network error during upload'));
          }
        };
        
        xhr.ontimeout = () => reject(new Error('Upload timeout - please check your connection'));
        
        xhr.onabort = () => reject(new Error('Upload was cancelled'));
      });

      // Set up processing timeout (45 seconds total)
      timeoutId = setTimeout(() => {
        xhr.abort();
        throw new Error('Processing timeout - the operation took too long');
      }, 45000);

      xhr.open('POST', '/api/auth/upload-id');
      xhr.timeout = 40000; // 40 second timeout for upload
      xhr.send(formData);

      const response = await uploadPromise;
      clearTimeout(timeoutId);

      if (response.success && response.data) {
        const extractedData = response.data.extractedData;
        const processingTime = Date.now() - processingStartTime;
        
        // Show success state briefly
        setUploadProgress(100);
        
        // Brief delay to show completion
        setTimeout(() => {
          setState(prev => ({
            ...prev,
            step: 'REVIEW',
            isProcessing: false,
            extractedData,
            error: undefined
          }));
          
          // Set editable data
          setEditableData(extractedData);
          
          // Notify parent component
          onDataExtracted(extractedData);
        }, 1000);
      } else {
        throw new Error(response.error || 'OCR processing failed');
      }
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      
      console.error('OCR processing error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to process image';
      
      setState(prev => ({
        ...prev,
        step: 'REVIEW',
        isProcessing: false,
        error: errorMessage
      }));
      
      onError(errorMessage);
    } finally {
      setUploadProgress(0);
    }
  }, [onDataExtracted, onError]);

  // Handle retry from error state
  const handleRetry = useCallback(() => {
    if (state.imageBlob) {
      setState(prev => ({
        ...prev,
        step: 'PROCESSING',
        isProcessing: true,
        error: undefined
      }));
      processImage(state.imageBlob);
    } else {
      setState(prev => ({
        ...prev,
        step: 'SELECT_METHOD',
        error: undefined
      }));
    }
  }, [state.imageBlob, processImage]);



  // Handle starting over
  const handleStartOver = useCallback(() => {
    setState({
      step: 'SELECT_METHOD',
      isProcessing: false
    });
    setUploadProgress(0);
  }, []);

  // Render compact step indicator
  const renderStepIndicator = () => {
    const steps = [
      { 
        key: 'SELECT_METHOD', 
        label: 'Choose Method', 
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        ),
        completed: ['CAMERA_CAPTURE', 'FILE_UPLOAD', 'PREVIEW', 'PROCESSING', 'REVIEW'].includes(state.step) 
      },
      { 
        key: 'CAPTURE', 
        label: 'Capture Image', 
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
        completed: ['PREVIEW', 'PROCESSING', 'REVIEW'].includes(state.step) 
      },
      { 
        key: 'PREVIEW', 
        label: 'Review Image', 
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        ),
        completed: ['PROCESSING', 'REVIEW'].includes(state.step) 
      },
      { 
        key: 'PROCESSING', 
        label: 'Process Data', 
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        ),
        completed: state.step === 'REVIEW' && !state.error 
      },
      { 
        key: 'REVIEW', 
        label: 'Review Data', 
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
        completed: false 
      }
    ];

    // Find current step index
    let currentStepIndex = 0;
    if (['CAMERA_CAPTURE', 'FILE_UPLOAD'].includes(state.step)) {
      currentStepIndex = 1;
    } else if (state.step === 'PREVIEW') {
      currentStepIndex = 2;
    } else if (state.step === 'PROCESSING') {
      currentStepIndex = 3;
    } else if (state.step === 'REVIEW') {
      currentStepIndex = 4;
    }

    // Show current step and next step (if exists)
    const visibleSteps = [];
    if (currentStepIndex < steps.length) {
      visibleSteps.push({ ...steps[currentStepIndex], isCurrent: true });
    }
    if (currentStepIndex + 1 < steps.length) {
      visibleSteps.push({ ...steps[currentStepIndex + 1], isNext: true });
    }

    return (
      <>
        {/* Mobile compact version */}
        <div className="sm:hidden flex items-center justify-between mb-4 px-3 py-2 bg-gray-50 rounded-lg">
          <div className="flex items-center space-x-2">
            <div className={`
              w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium
              ${visibleSteps.find(s => s.isCurrent)?.completed 
                ? 'bg-green-500 text-white' 
                : 'bg-blue-500 text-white'
              }
            `}>
              {visibleSteps.find(s => s.isCurrent)?.completed ? (
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                currentStepIndex + 1
              )}
            </div>
            <div className="text-sm font-medium text-gray-900">
              {visibleSteps.find(s => s.isCurrent)?.label || 'Getting Started'}
            </div>
          </div>
          <div className="text-xs text-gray-500">
            {currentStepIndex + 1} of {steps.length}
          </div>
        </div>

        {/* Desktop version with icons */}
        <div className="hidden sm:flex items-center justify-between mb-6 px-3 py-2 bg-gray-50 rounded-lg">
          <div className="flex items-center space-x-4">
            {visibleSteps.map((step, index) => (
              <div key={step.key} className="flex items-center group relative">
                <div className={`
                  w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200
                  ${step.completed 
                    ? 'bg-green-500 text-white' 
                    : step.isCurrent
                    ? 'bg-blue-500 text-white'
                    : step.isNext
                    ? 'bg-blue-100 text-blue-600 border-2 border-blue-300'
                    : 'bg-gray-200 text-gray-500'
                  }
                `}>
                  {step.completed ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    step.icon
                  )}
                </div>
                
                {/* Tooltip on hover */}
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap z-10">
                  {step.label}
                  <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-2 border-r-2 border-t-2 border-transparent border-t-gray-900"></div>
                </div>
                
                {/* Connection line */}
                {index < visibleSteps.length - 1 && (
                  <div className={`w-8 h-0.5 mx-2 transition-colors duration-200 ${
                    step.completed ? 'bg-green-500' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
          
          {/* Current step label */}
          <div className="text-right">
            <div className="text-sm font-medium text-gray-900">
              {visibleSteps.find(s => s.isCurrent)?.label || 'Getting Started'}
            </div>
            <div className="text-xs text-gray-500">
              Step {currentStepIndex + 1} of {steps.length}
            </div>
          </div>
        </div>
      </>
    );
  };

  // Render current step content
  const renderStepContent = () => {
    switch (state.step) {
      case 'SELECT_METHOD':
        return (
          <div className="text-center space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Upload Your ID</h2>
              <p className="text-gray-600">
                Choose how you'd like to provide your ID for verification
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
              {/* Camera Option */}
              <button
                onClick={() => handleMethodSelection('camera')}
                className="p-6 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all duration-200 group"
              >
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                    <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Take Photo</h3>
                  <p className="text-gray-600 text-sm">
                    Use your device camera to capture your ID
                  </p>
                </div>
              </button>

              {/* Upload Option */}
              <button
                onClick={() => handleMethodSelection('upload')}
                className="p-6 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all duration-200 group"
              >
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center group-hover:bg-green-200 transition-colors">
                    <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Upload File</h3>
                  <p className="text-gray-600 text-sm">
                    Select an existing photo from your device
                  </p>
                </div>
              </button>
            </div>

            {state.error && (
              <div className="max-w-md mx-auto p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-red-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <p className="text-red-800 text-sm">{state.error}</p>
                </div>
              </div>
            )}
          </div>
        );

      case 'CAMERA_CAPTURE':
        return (
          <div className="space-y-4">
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-2">Take Photo of Your ID</h2>
              <p className="text-gray-600">
                Position your ID within the frame and take a clear photo
              </p>
            </div>
            <CameraCapture
              onCapture={handleCameraCapture}
              onCancel={handleCameraCancel}
            />
          </div>
        );

      case 'FILE_UPLOAD':
        return (
          <div className="space-y-4">
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-2">Upload Your ID</h2>
              <p className="text-gray-600">
                Select a clear photo of your ID from your device
              </p>
            </div>
            <FileUpload
              onFileSelected={handleFileSelected}
              onError={handleFileUploadError}
              isUploading={state.isProcessing}
              uploadProgress={uploadProgress}
            />
            <div className="text-center">
              <button
                onClick={() => setState(prev => ({ ...prev, step: 'SELECT_METHOD' }))}
                className="text-blue-600 hover:text-blue-800 text-sm underline"
              >
                Back to method selection
              </button>
            </div>
          </div>
        );

      case 'PREVIEW':
        return (
          <div className="space-y-4">
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-2">Review Your Photo</h2>
              <p className="text-gray-600">
                Make sure your ID is clear and readable before processing
              </p>
            </div>
            {state.imageBlob && (
              <ImagePreview
                imageBlob={state.imageBlob}
                onConfirm={handleImageConfirm}
                onRetake={handleRetake}
              />
            )}
          </div>
        );

      case 'PROCESSING':
        return (
          <LoadingIndicator
            type={uploadProgress > 0 && uploadProgress < 100 ? 'upload' : 'processing'}
            progress={uploadProgress}
            estimatedTime={25}
            showCancel={true}
            onCancel={handleStartOver}
          />
        );

      case 'REVIEW':
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                {state.error ? 'Processing Failed' : 'Review Extracted Information'}
              </h2>
              <p className="text-gray-600">
                {state.error 
                  ? 'We encountered an issue processing your ID'
                  : 'Please review and edit the information we extracted from your ID'
                }
              </p>
            </div>

            {state.error ? (
              <div className="max-w-md mx-auto">
                <ErrorDisplay
                  error={state.error}
                  onRetry={handleRetry}
                  onStartOver={handleStartOver}
                />
              </div>
            ) : state.extractedData ? (
              <div className="max-w-2xl mx-auto">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center">
                    <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-green-800 font-medium">
                      Information successfully extracted! 
                      <span className="font-normal ml-1">
                        (Confidence: {Math.round(state.extractedData.ocrConfidence)}%)
                      </span>
                    </p>
                  </div>
                </div>

                {/* Extracted Data Display with Editable Form Fields */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Extracted Information</h3>
                    <button
                      onClick={() => setIsEditing(!isEditing)}
                      className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                    >
                      {isEditing ? 'View Only' : 'Edit Information'}
                    </button>
                  </div>

                  {isEditing && editableData ? (
                    <form className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Document Type */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Document Type
                          </label>
                          <select
                            value={editableData.documentType}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              documentType: e.target.value as 'DRIVERS_LICENSE' | 'STATE_ID'
                            })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          >
                            <option value="DRIVERS_LICENSE">Driver's License</option>
                            <option value="STATE_ID">State ID</option>
                          </select>
                        </div>

                        {/* Full Name */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Full Name
                          </label>
                          <input
                            type="text"
                            value={editableData.fullName}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              fullName: e.target.value
                            })}
                            placeholder="Full name as it appears on ID"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        {/* First Name */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            First Name
                          </label>
                          <input
                            type="text"
                            value={editableData.firstName}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              firstName: e.target.value
                            })}
                            placeholder="First name"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        {/* Last Name */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Last Name
                          </label>
                          <input
                            type="text"
                            value={editableData.lastName}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              lastName: e.target.value
                            })}
                            placeholder="Last name"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        {/* Date of Birth */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Date of Birth
                          </label>
                          <input
                            type="date"
                            value={editableData.dateOfBirth}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              dateOfBirth: e.target.value
                            })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        {/* Address */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Street Address
                          </label>
                          <input
                            type="text"
                            value={editableData.address}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              address: e.target.value
                            })}
                            placeholder="Street address"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        {/* City */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            City
                          </label>
                          <input
                            type="text"
                            value={editableData.city}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              city: e.target.value
                            })}
                            placeholder="City"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        {/* State */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            State
                          </label>
                          <input
                            type="text"
                            value={editableData.state}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              state: e.target.value
                            })}
                            placeholder="State"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        {/* ZIP Code */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            ZIP Code
                          </label>
                          <input
                            type="text"
                            value={editableData.zipCode}
                            onChange={(e) => setEditableData({
                              ...editableData,
                              zipCode: e.target.value
                            })}
                            placeholder="ZIP code"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                        <div className="text-sm text-gray-600">
                          <span className="font-medium">OCR Confidence:</span> {Math.round(editableData.ocrConfidence)}%
                        </div>
                        <div className="flex space-x-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditableData(state.extractedData || null);
                              setIsEditing(false);
                            }}
                            className="px-4 py-2 text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 transition-colors"
                          >
                            Reset Changes
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editableData) {
                                // Update the state with the edited data
                                setState(prev => ({
                                  ...prev,
                                  extractedData: editableData
                                }));
                                // Notify parent component of the updated data
                                onDataExtracted(editableData);
                                setIsEditing(false);
                              }
                            }}
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Document Type</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.documentType.replace('_', ' ')}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.fullName || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.firstName || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.lastName || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.dateOfBirth || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Street Address</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.address || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.city || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.state || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">ZIP Code</label>
                        <p className="text-gray-900 py-2">
                          {state.extractedData.zipCode || <span className="text-gray-500 italic">Not detected</span>}
                        </p>
                      </div>
                    </div>
                  )}
                  
                  <div className="mt-6 pt-4 border-t border-gray-200 text-center">
                    <p className="text-sm text-gray-600 mb-4">
                      {isEditing 
                        ? 'Edit the information above and click "Save Changes" to update the extracted data.'
                        : 'This information will be used to populate your registration form. Click "Edit Information" to make changes.'
                      }
                    </p>
                    <div className="flex justify-center space-x-4">
                      <button
                        onClick={handleStartOver}
                        className="text-blue-600 hover:text-blue-800 text-sm underline"
                      >
                        Process different ID
                      </button>
                      {!isEditing && (
                        <button
                          onClick={() => {
                            if (editableData) {
                              onDataExtracted(editableData);
                            }
                          }}
                          className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm"
                        >
                          Use This Information
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Step Indicator */}
      {renderStepIndicator()}

      {/* Step Content */}
      <div className="min-h-[400px]">
        {renderStepContent()}
      </div>
    </div>
  );
};