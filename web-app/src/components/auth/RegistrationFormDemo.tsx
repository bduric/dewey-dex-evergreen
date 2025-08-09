import React from 'react';
import RegistrationForm from './RegistrationForm';

/**
 * Demo component to showcase the registration form with ID upload integration
 * This component demonstrates the complete registration flow including:
 * - ID document upload and OCR processing
 * - Auto-population of form fields from extracted data
 * - Manual editing of auto-filled information
 * - Form validation and submission
 */
const RegistrationFormDemo: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Registration Demo</h1>
          <p className="mt-2 text-sm text-gray-600">
            Complete registration form with ID verification
          </p>
        </div>
        
        <div className="bg-white shadow-md rounded-lg p-6">
          <RegistrationForm />
        </div>
        
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-blue-900 mb-2">How it works:</h3>
          <ol className="list-decimal list-inside text-sm text-blue-800 space-y-1">
            <li>Click "Upload ID" to start the ID verification process</li>
            <li>Upload a photo of your driver's license or state ID</li>
            <li>The system will automatically extract your information using OCR</li>
            <li>Review and edit the auto-filled information if needed</li>
            <li>Complete the remaining fields and create your account</li>
          </ol>
        </div>
        
        <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-green-900 mb-2">Features:</h3>
          <ul className="list-disc list-inside text-sm text-green-800 space-y-1">
            <li>Camera capture and file upload support</li>
            <li>OCR processing with confidence scoring</li>
            <li>Auto-population of personal information</li>
            <li>Editable form fields for corrections</li>
            <li>Comprehensive form validation</li>
            <li>Secure storage of ID data and user information</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default RegistrationFormDemo;