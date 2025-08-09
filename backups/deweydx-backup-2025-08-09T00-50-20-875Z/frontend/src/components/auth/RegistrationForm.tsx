import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { validateRegistration, ValidationErrors } from '../../utils/validation';
import FormInput from './FormInput'; // Make sure this path is correct
import FormButton from './FormButton';
import FormAlert from './FormAlert';
import { api } from '../../services/api';
import { IDUploadComponent } from './id-verification/IDUploadComponent';
import { ExtractedIDData } from '../../../../shared/src/types/idProcessing';

const RegistrationForm: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    dateOfBirth: '',
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showIDUpload, setShowIDUpload] = useState(false);
  const [extractedIDData, setExtractedIDData] = useState<ExtractedIDData | null>(null);
  const [idUploadError, setIdUploadError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    // console.log('Input changed:', { name, value }); // Optional: Re-enable for debugging if needed
    setFormData((prev) => ({ ...prev, [name]: value }));

    // Clear specific field error when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  // Handle ID data extraction from OCR
  const handleIDDataExtracted = (data: ExtractedIDData) => {
    setExtractedIDData(data);
    setIdUploadError(null);
    
    // Pre-populate form fields with extracted data
    setFormData(prev => ({
      ...prev,
      name: data.fullName || prev.name,
      address: data.address || prev.address,
      city: data.city || prev.city,
      state: data.state || prev.state,
      zipCode: data.zipCode || prev.zipCode,
      dateOfBirth: data.dateOfBirth || prev.dateOfBirth,
    }));

    // Hide ID upload component after successful extraction
    setShowIDUpload(false);
  };

  // Handle ID upload errors
  const handleIDUploadError = (error: string) => {
    setIdUploadError(error);
  };

  // Toggle ID upload component
  const toggleIDUpload = () => {
    setShowIDUpload(!showIDUpload);
    setIdUploadError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    // Password match validation
    if (formData.password !== formData.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: 'Passwords do not match' }));
      return;
    }

    // Validate form data
    const validationErrors = validateRegistration({
      name: formData.name,
      email: formData.email,
      password: formData.password,
      confirmPassword: formData.confirmPassword,
      address: formData.address,
      city: formData.city,
      state: formData.state,
      zipCode: formData.zipCode,
      dateOfBirth: formData.dateOfBirth,
    });

    if (validationErrors) {
      setErrors(validationErrors);
      return;
    }

    // Submit form data
    try {
      setIsLoading(true);
      // Generate a proper library card ID format (ABC-123456)
      const generateLibraryCardId = () => {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const numbers = '0123456789';
        
        let result = '';
        // 3 random letters
        for (let i = 0; i < 3; i++) {
          result += letters.charAt(Math.floor(Math.random() * letters.length));
        }
        result += '-';
        // 6 random numbers
        for (let i = 0; i < 6; i++) {
          result += numbers.charAt(Math.floor(Math.random() * numbers.length));
        }
        
        return result;
      };

      const response = await api.auth.register({
        email: formData.email,
        password: formData.password,
        name: formData.name,
        libraryCardId: generateLibraryCardId(), // Generate a proper library card ID
        address: formData.address,
        city: formData.city,
        state: formData.state,
        zipCode: formData.zipCode,
        dateOfBirth: formData.dateOfBirth,
        // Include ID verification data if available
        ...(extractedIDData && {
          idData: {
            documentType: extractedIDData.documentType,
            imageUrl: extractedIDData.imageUrl,
            idFirstName: extractedIDData.firstName,
            idLastName: extractedIDData.lastName,
            idFullName: extractedIDData.fullName,
            idAddress: extractedIDData.address,
            idCity: extractedIDData.city,
            idState: extractedIDData.state,
            idZipCode: extractedIDData.zipCode,
            idDateOfBirth: extractedIDData.dateOfBirth,
            ocrConfidence: extractedIDData.ocrConfidence,
          }
        })
      });

      // Store token in localStorage
      localStorage.setItem('token', response.data.token);

      // Redirect to onboarding with intended destination (if any)
      const from = (location.state as any)?.from?.pathname || '/';
      navigate('/onboarding', { state: { from: from } });
    } catch (error: any) {
      console.error('Registration error:', error);
      if (error.error?.message) {
        setApiError(error.error.message);
      } else {
        setApiError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
      <h2 className="text-2xl font-bold mb-6">Create Your Account</h2>
      <p className="text-gray-600 mb-6 text-sm">
        Create your account to start building your personal library collection.
      </p>

      {apiError && (
        <FormAlert
          type="error"
          message={apiError}
          onClose={() => setApiError(null)}
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ID Upload Section */}
        <div className="border-b border-gray-200 pb-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-medium text-gray-900">Identity Verification</h3>
            <button
              type="button"
              onClick={toggleIDUpload}
              className="text-sm text-red-600 hover:text-red-800 font-medium"
            >
              {extractedIDData ? 'Update ID' : 'Upload ID'}
            </button>
          </div>
          
          {extractedIDData && (
            <div className="bg-green-50 border border-green-200 rounded-md p-3 mb-3">
              <div className="flex items-center">
                <svg className="h-5 w-5 text-green-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="text-sm text-green-800">
                  ID verified - Information has been auto-filled below
                </span>
              </div>
            </div>
          )}

          {idUploadError && (
            <FormAlert
              type="error"
              message={idUploadError}
              onClose={() => setIdUploadError(null)}
            />
          )}

          {showIDUpload && (
            <div className="mt-4">
              <div className="bg-white border border-gray-200 rounded-lg p-3 sm:p-4 overflow-hidden">
                <IDUploadComponent
                  onDataExtracted={handleIDDataExtracted}
                  onError={handleIDUploadError}
                />
              </div>
            </div>
          )}

          <p className="text-xs text-gray-500 mt-2">
            Upload your driver's license or state ID to automatically fill in your information below.
          </p>
        </div>

        {/* Personal Information Section */}
        <div className="space-y-5">
          <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
            Personal Information
          </h3>

          <FormInput
            id="name"
            label="Full Name"
            type="text"
            value={formData.name}
            onChange={handleChange}
            error={errors.name}
            placeholder="John Doe"
            required
            autoComplete="name"
            name="name"
          />

          {/* Street Address - Full Width for Better Readability */}
          <FormInput
            id="address"
            label="Street Address"
            type="text"
            value={formData.address}
            onChange={handleChange}
            error={errors.address}
            placeholder="123 Main St"
            required
            autoComplete="street-address"
            name="address"
          />

          {/* City and State Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
            <FormInput
              id="city"
              label="City"
              type="text"
              value={formData.city}
              onChange={handleChange}
              error={errors.city}
              placeholder="Anytown"
              required
              autoComplete="address-level2"
              name="city"
            />

            <FormInput
              id="state"
              label="State"
              type="text"
              value={formData.state}
              onChange={handleChange}
              error={errors.state}
              placeholder="CA"
              required
              autoComplete="address-level1"
              name="state"
            />
          </div>

          {/* ZIP Code and Date of Birth Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
            <FormInput
              id="zipCode"
              label="ZIP Code"
              type="text"
              value={formData.zipCode}
              onChange={handleChange}
              error={errors.zipCode}
              placeholder="12345"
              required
              autoComplete="postal-code"
              name="zipCode"
            />

            <FormInput
              id="dateOfBirth"
              label="Date of Birth"
              type="date"
              value={formData.dateOfBirth}
              onChange={handleChange}
              error={errors.dateOfBirth}
              required
              name="dateOfBirth"
            />
          </div>
        </div>

        {/* Account Credentials Section */}
        <div className="space-y-5 pt-6">
          <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
            Account Credentials
          </h3>

          <FormInput
            id="email"
            label="Email Address"
            type="email"
            value={formData.email}
            onChange={handleChange}
            error={errors.email}
            placeholder="your@email.com"
            required
            autoComplete="email"
            name="email"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
            <FormInput
              id="password"
              label="Password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              error={errors.password}
              required
              autoComplete="new-password"
              name="password"
            />

            <FormInput
              id="confirmPassword"
              label="Confirm Password"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              error={errors.confirmPassword}
              required
              autoComplete="new-password"
              name="confirmPassword"
            />
          </div>
        </div>

        <div className="pt-2">
          <FormButton
            type="submit"
            disabled={isLoading}
            isLoading={isLoading}
            variant="primary"
            fullWidth
          >
            Create Account
          </FormButton>
        </div>

        <div className="text-center mt-4">
          <p className="text-sm text-gray-600">
            Already have an account?{' '}
            <a href="/login" className="text-red-600 hover:text-red-800 font-medium">
              Sign In
            </a>
          </p>
        </div>
      </form>
    </div>
  );
};

export default RegistrationForm;