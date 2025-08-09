import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { validateRegistration, ValidationErrors } from '../../utils/validation';
import FormInput from './FormInput';
import FormButton from './FormButton';
import FormAlert from './FormAlert';
import { api } from '../../services/api';

// Registration modes
enum RegistrationMode {
  SELECT = 'select',
  EXISTING_USER = 'existing',
  NEW_USER = 'new'
}

const EnhancedRegistrationForm: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<RegistrationMode>(RegistrationMode.SELECT);
  
  // Existing library user form
  const [existingUserForm, setExistingUserForm] = useState({
    libraryCardId: '',
    pin: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  
  // New library user application form
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    phone: '',
    birthdate: '',
  });
  
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'verifying' | 'success' | 'failed'>('idle');

  // Handle existing user form changes
  const handleExistingUserChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setExistingUserForm((prev) => ({ ...prev, [name]: value }));
    
    // Clear specific field error when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  // Handle new user form changes
  const handleNewUserChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setNewUserForm((prev) => ({ ...prev, [name]: value }));
    
    // Clear specific field error when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  // Verify library card and PIN with ILS
  const verifyLibraryCard = async () => {
    setVerificationStatus('verifying');
    setApiError(null);
    
    try {
      // Call the ILS verification endpoint
      const response = await api.auth.verifyLibraryCard(
        existingUserForm.libraryCardId, 
        existingUserForm.pin
      );
      
      if (response.data.valid) {
        // If valid, pre-fill the email field with the one from ILS if available
        if (response.data.patronInfo?.email) {
          setExistingUserForm(prev => ({
            ...prev,
            email: response.data.patronInfo.email
          }));
        }
        setVerificationStatus('success');
      } else {
        setVerificationStatus('failed');
        setApiError('Invalid library card or PIN. Please check your information and try again.');
      }
    } catch (error: any) {
      console.error('Library card verification error:', error);
      setVerificationStatus('failed');
      if (error.error?.message) {
        setApiError(error.error.message);
      } else {
        setApiError('Failed to verify library card. Please try again later.');
      }
    }
  };

  // Handle existing user registration
  const handleExistingUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    // Password match validation
    if (existingUserForm.password !== existingUserForm.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: 'Passwords do not match' }));
      return;
    }

    // Validate form data
    const validationErrors = validateRegistration({
      libraryCardId: existingUserForm.libraryCardId,
      email: existingUserForm.email,
      password: existingUserForm.password,
    });

    if (validationErrors) {
      setErrors(validationErrors);
      return;
    }

    // Submit form data
    try {
      setIsLoading(true);
      const response = await api.auth.registerExistingPatron({
        libraryCardId: existingUserForm.libraryCardId,
        pin: existingUserForm.pin,
        email: existingUserForm.email,
        password: existingUserForm.password,
      });

      // Store token in localStorage
      localStorage.setItem('token', response.data.token);

      // Redirect to onboarding or home page
      navigate('/onboarding');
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

  // Handle new user application
  const handleNewUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    // Password match validation
    if (newUserForm.password !== newUserForm.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: 'Passwords do not match' }));
      return;
    }

    // Validate form data (simplified for brevity)
    if (!newUserForm.name || !newUserForm.email || !newUserForm.password || 
        !newUserForm.address || !newUserForm.city || !newUserForm.state || 
        !newUserForm.zipCode || !newUserForm.phone) {
      setApiError('Please fill in all required fields');
      return;
    }

    // Submit form data
    try {
      setIsLoading(true);
      const response = await api.auth.applyForLibraryCard({
        name: newUserForm.name,
        email: newUserForm.email,
        password: newUserForm.password,
        address: newUserForm.address,
        city: newUserForm.city,
        state: newUserForm.state,
        zipCode: newUserForm.zipCode,
        phone: newUserForm.phone,
        birthdate: newUserForm.birthdate,
      });

      // Show success message and redirect
      if (response.data.success) {
        // In a real app, we might show a confirmation page instead
        navigate('/registration-confirmation', { 
          state: { 
            message: 'Your library card application has been submitted successfully! You will receive an email with further instructions.',
            applicationId: response.data.applicationId
          } 
        });
      }
    } catch (error: any) {
      console.error('Library card application error:', error);
      if (error.error?.message) {
        setApiError(error.error.message);
      } else {
        setApiError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Render mode selection
  if (mode === RegistrationMode.SELECT) {
    return (
      <div className="max-w-md mx-auto">
        <h2 className="text-2xl font-bold mb-6">Create Your Account</h2>
        
        <div className="space-y-6">
          <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
            <h3 className="text-xl font-semibold mb-3">I have a library card</h3>
            <p className="text-gray-400 mb-4">
              If you already have a library card, you can link it to your DeweyDex account.
            </p>
            <FormButton
              type="button"
              variant="primary"
              fullWidth
              onClick={() => setMode(RegistrationMode.EXISTING_USER)}
            >
              Link My Library Card
            </FormButton>
          </div>
          
          <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
            <h3 className="text-xl font-semibold mb-3">I need a library card</h3>
            <p className="text-gray-400 mb-4">
              Don't have a library card yet? Apply for one and get access to all library services.
            </p>
            <FormButton
              type="button"
              variant="outline"
              fullWidth
              onClick={() => setMode(RegistrationMode.NEW_USER)}
            >
              Apply for a Library Card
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
        </div>
      </div>
    );
  }

  // Render existing user form
  if (mode === RegistrationMode.EXISTING_USER) {
    return (
      <div className="max-w-md mx-auto">
        <h2 className="text-2xl font-bold mb-6">Link Your Library Card</h2>
        
        {apiError && (
          <FormAlert
            type="error"
            message={apiError}
            onClose={() => setApiError(null)}
          />
        )}
        
        <form onSubmit={handleExistingUserSubmit} className="space-y-4">
          <div className="bg-gray-800 p-6 rounded-lg border border-gray-700 mb-6">
            <h3 className="text-lg font-semibold mb-4">Library Card Verification</h3>
            
            <FormInput
              id="libraryCardId"
              label="Library Card ID"
              type="text"
              value={existingUserForm.libraryCardId}
              onChange={handleExistingUserChange}
              error={errors.libraryCardId}
              placeholder="XXX-123456"
              required
              autoComplete="off"
              name="libraryCardId"
              disabled={verificationStatus === 'success'}
            />
            
            <FormInput
              id="pin"
              label="PIN / Password"
              type="password"
              value={existingUserForm.pin}
              onChange={handleExistingUserChange}
              error={errors.pin}
              required
              autoComplete="off"
              name="pin"
              disabled={verificationStatus === 'success'}
            />
            
            {verificationStatus !== 'success' && (
              <div className="mt-4">
                <FormButton
                  type="button"
                  variant="secondary"
                  onClick={verifyLibraryCard}
                  disabled={isLoading || !existingUserForm.libraryCardId || !existingUserForm.pin}
                  isLoading={verificationStatus === 'verifying'}
                >
                  Verify Library Card
                </FormButton>
              </div>
            )}
            
            {verificationStatus === 'success' && (
              <div className="mt-4 p-3 bg-green-900/30 border border-green-800 rounded-md">
                <p className="text-green-400 flex items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Library card verified successfully!
                </p>
              </div>
            )}
          </div>
          
          {verificationStatus === 'success' && (
            <>
              <FormInput
                id="email"
                label="Email Address"
                type="email"
                value={existingUserForm.email}
                onChange={handleExistingUserChange}
                error={errors.email}
                placeholder="your@email.com"
                required
                autoComplete="email"
                name="email"
              />
              
              <FormInput
                id="password"
                label="Create Password"
                type="password"
                value={existingUserForm.password}
                onChange={handleExistingUserChange}
                error={errors.password}
                required
                autoComplete="new-password"
                name="password"
              />
              
              <FormInput
                id="confirmPassword"
                label="Confirm Password"
                type="password"
                value={existingUserForm.confirmPassword}
                onChange={handleExistingUserChange}
                error={errors.confirmPassword}
                required
                autoComplete="new-password"
                name="confirmPassword"
              />
              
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
            </>
          )}
          
          <div className="flex justify-between items-center mt-6">
            <button
              type="button"
              onClick={() => {
                setMode(RegistrationMode.SELECT);
                setVerificationStatus('idle');
                setApiError(null);
              }}
              className="text-sm text-gray-400 hover:text-white"
            >
              ← Back
            </button>
            
            <a href="/login" className="text-sm text-red-600 hover:text-red-800 font-medium">
              Sign In Instead
            </a>
          </div>
        </form>
      </div>
    );
  }

  // Render new user application form
  return (
    <div className="max-w-md mx-auto">
      <h2 className="text-2xl font-bold mb-6">Apply for a Library Card</h2>
      
      {apiError && (
        <FormAlert
          type="error"
          message={apiError}
          onClose={() => setApiError(null)}
        />
      )}
      
      <form onSubmit={handleNewUserSubmit} className="space-y-4">
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700 mb-6">
          <h3 className="text-lg font-semibold mb-4">Personal Information</h3>
          
          <FormInput
            id="name"
            label="Full Name"
            type="text"
            value={newUserForm.name}
            onChange={handleNewUserChange}
            error={errors.name}
            placeholder="John Doe"
            required
            autoComplete="name"
            name="name"
          />
          
          <FormInput
            id="email"
            label="Email Address"
            type="email"
            value={newUserForm.email}
            onChange={handleNewUserChange}
            error={errors.email}
            placeholder="your@email.com"
            required
            autoComplete="email"
            name="email"
          />
          
          <FormInput
            id="birthdate"
            label="Date of Birth"
            type="date"
            value={newUserForm.birthdate}
            onChange={handleNewUserChange}
            error={errors.birthdate}
            required
            name="birthdate"
          />
          
          <FormInput
            id="phone"
            label="Phone Number"
            type="tel"
            value={newUserForm.phone}
            onChange={handleNewUserChange}
            error={errors.phone}
            placeholder="(123) 456-7890"
            required
            autoComplete="tel"
            name="phone"
          />
        </div>
        
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700 mb-6">
          <h3 className="text-lg font-semibold mb-4">Address</h3>
          
          <FormInput
            id="address"
            label="Street Address"
            type="text"
            value={newUserForm.address}
            onChange={handleNewUserChange}
            error={errors.address}
            placeholder="123 Main St"
            required
            autoComplete="street-address"
            name="address"
          />
          
          <FormInput
            id="city"
            label="City"
            type="text"
            value={newUserForm.city}
            onChange={handleNewUserChange}
            error={errors.city}
            placeholder="Anytown"
            required
            autoComplete="address-level2"
            name="city"
          />
          
          <div className="grid grid-cols-2 gap-4">
            <FormInput
              id="state"
              label="State"
              type="text"
              value={newUserForm.state}
              onChange={handleNewUserChange}
              error={errors.state}
              placeholder="CA"
              required
              autoComplete="address-level1"
              name="state"
            />
            
            <FormInput
              id="zipCode"
              label="ZIP Code"
              type="text"
              value={newUserForm.zipCode}
              onChange={handleNewUserChange}
              error={errors.zipCode}
              placeholder="12345"
              required
              autoComplete="postal-code"
              name="zipCode"
            />
          </div>
        </div>
        
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700 mb-6">
          <h3 className="text-lg font-semibold mb-4">Account Password</h3>
          
          <FormInput
            id="password"
            label="Create Password"
            type="password"
            value={newUserForm.password}
            onChange={handleNewUserChange}
            error={errors.password}
            required
            autoComplete="new-password"
            name="password"
          />
          
          <FormInput
            id="confirmPassword"
            label="Confirm Password"
            type="password"
            value={newUserForm.confirmPassword}
            onChange={handleNewUserChange}
            error={errors.confirmPassword}
            required
            autoComplete="new-password"
            name="confirmPassword"
          />
        </div>
        
        <div className="pt-2">
          <FormButton
            type="submit"
            disabled={isLoading}
            isLoading={isLoading}
            variant="primary"
            fullWidth
          >
            Submit Application
          </FormButton>
        </div>
        
        <div className="flex justify-between items-center mt-6">
          <button
            type="button"
            onClick={() => {
              setMode(RegistrationMode.SELECT);
              setApiError(null);
            }}
            className="text-sm text-gray-400 hover:text-white"
          >
            ← Back
          </button>
          
          <a href="/login" className="text-sm text-red-600 hover:text-red-800 font-medium">
            Sign In Instead
          </a>
        </div>
      </form>
    </div>
  );
};

export default EnhancedRegistrationForm;