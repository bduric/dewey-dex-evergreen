import React, { useState } from 'react';
import { FileUpload } from './FileUpload';

export const FileUploadDemo: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleFileSelected = (file: File) => {
    setSelectedFile(file);
    setError(null);
    console.log('File selected:', file.name, file.size, file.type);
    
    // Simulate upload process
    simulateUpload();
  };

  const handleError = (errorMessage: string) => {
    setError(errorMessage);
    setSelectedFile(null);
    console.error('File upload error:', errorMessage);
  };

  const simulateUpload = () => {
    setIsUploading(true);
    setUploadProgress(0);
    
    const interval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsUploading(false);
          return 100;
        }
        return prev + 10;
      });
    }, 200);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setError(null);
    setIsUploading(false);
    setUploadProgress(0);
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">
        ID Upload Demo
      </h2>
      
      <FileUpload
        onFileSelected={handleFileSelected}
        onError={handleError}
        isUploading={isUploading}
        uploadProgress={uploadProgress}
      />
      
      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
          <div className="flex">
            <svg className="w-5 h-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-red-800">Upload Error</h3>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}
      
      {selectedFile && !isUploading && uploadProgress === 100 && (
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-md">
          <div className="flex">
            <svg className="w-5 h-5 text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-green-800">Upload Successful</h3>
              <p className="text-sm text-green-700 mt-1">
                {selectedFile.name} has been uploaded successfully and is ready for OCR processing.
              </p>
            </div>
          </div>
        </div>
      )}
      
      {(selectedFile || error) && (
        <div className="mt-6 text-center">
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Reset Demo
          </button>
        </div>
      )}
      
      <div className="mt-8 text-sm text-gray-600">
        <h3 className="font-medium mb-2">Demo Features:</h3>
        <ul className="space-y-1 list-disc list-inside">
          <li>Drag and drop file upload</li>
          <li>File format and size validation</li>
          <li>Image preview with quality analysis</li>
          <li>Real-time feedback on image quality</li>
          <li>Upload progress indication</li>
          <li>Error handling and retry options</li>
        </ul>
      </div>
    </div>
  );
};