import React, { useState } from 'react';
import { CameraCapture } from './CameraCapture';
import { ImagePreview } from './ImagePreview';

export const IDVerificationDemo: React.FC = () => {
  const [step, setStep] = useState<'camera' | 'preview' | 'complete'>('camera');
  const [capturedImage, setCapturedImage] = useState<Blob | null>(null);

  const handleCapture = (imageBlob: Blob) => {
    setCapturedImage(imageBlob);
    setStep('preview');
  };

  const handleCancel = () => {
    setStep('camera');
    setCapturedImage(null);
  };

  const handleConfirm = () => {
    setStep('complete');
    // Here you would normally send the image to the backend for OCR processing
    console.log('Image confirmed for processing:', capturedImage);
  };

  const handleRetake = () => {
    setStep('camera');
    setCapturedImage(null);
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold text-center mb-6">ID Verification Demo</h1>
      
      {step === 'camera' && (
        <div>
          <h2 className="text-lg font-semibold mb-4">Step 1: Capture Your ID</h2>
          <CameraCapture onCapture={handleCapture} onCancel={handleCancel} />
        </div>
      )}

      {step === 'preview' && capturedImage && (
        <div>
          <h2 className="text-lg font-semibold mb-4">Step 2: Review Your Photo</h2>
          <ImagePreview 
            imageBlob={capturedImage} 
            onConfirm={handleConfirm} 
            onRetake={handleRetake} 
          />
        </div>
      )}

      {step === 'complete' && (
        <div className="text-center">
          <h2 className="text-lg font-semibold mb-4">Step 3: Processing Complete</h2>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <svg className="w-12 h-12 text-green-600 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-green-800">Your ID has been captured successfully!</p>
            <p className="text-green-600 text-sm mt-2">
              In a real application, this would be sent to the backend for OCR processing.
            </p>
          </div>
          <button
            onClick={() => {
              setStep('camera');
              setCapturedImage(null);
            }}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );
};