import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCity } from '../../contexts/CityContext';
import CitySelector from '../common/CitySelector';
import FormInput from './FormInput';
import FormButton from './FormButton';
import FormAlert from './FormAlert';
import { validateRegistration, ValidationErrors } from '../../utils/validation';
import { api } from '../../services/api';

interface MultiTenantRegistrationData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  libraryCardId: string;
  cityId: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  dateOfBirth: string;
}

const MultiTenantRegistrationForm: React.FC = () => {
  const navigate = useNavigate();
  const { currentCityId, currentCity, switchCity } = useCity();
  const [step, setStep] = useState<'city' | 'details'>('city');
  const [formData, setFormData] = useState<MultiTenantRegistrationData>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    libraryCardId: '',
    cityId: currentCityId,
    address: '',
    city: '',
    state: '',
    zipCode: '',
    dateOfBirth: '',
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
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

  const handleCitySelection = () => {
    if (!currentCityId || currentCityId === 'default') {
      setErrors({ cityId: 'Please select your library system' });
      return;
    }
    
    setFormData(prev => ({ ...prev, cityId: currentCityId }));
    setErrors({});
    setStep('details');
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
    const validationErrors = validateRegistration(formData);
    if (validationErrors) {
      setErrors(validationErrors);
      return;
    }

    try {
      setIsLoading(true);
      
      // Register user with city context
      const response = await api.auth.register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        libraryCardId: formData.libraryCardId,
        cityId: formData.cityId,
        address: formData.address,
        city: formData.city,
        state: formData.state,
        zipCode: formData.zipCode,
        dateOfBirth: formData.dateOfBirth,
      });

      // Switch to user's selected city
      if (formData.cityId !== currentCityId) {
        switchCity(formData.cityId);
      }

      // Redirect to login or onboarding
      navigate('/login', { 
        state: { 
          message: 'Account created successfully! Please sign in.',
          cityId: formData.cityId 
        } 
      });

    } catch (error: any) {
      console.error('Registration error:', error);
      if (error.error?.message) {
        setApiError(error.error.message);
      } else {
        setApiError('Registration failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Step 1: City Selection
  if (step === 'city') {
    return (
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">
            Welcome to DeweyDex
          </h2>
          <p className="text-gray-600">
            First, let's connect you with your library system
          </p>
        </div>

        {errors.cityId && (
          <FormAlert
            type="error"
            message={errors.cityId}
            onClose={() => setErrors({})}
          />
        )}

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Select Your Library System
            </label>
            <CitySelector showLabel={false} className="w-full" />
          </div>

          {currentCity && currentCity.id !== 'default' && (
            <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
              <div className="flex items-start">
                <svg className="h-5 w-5 text-blue-400 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
                <div className="text-sm">
                  <p className="font-medium text-blue-800">
                    Creating account for {currentCity.name}
                  </p>
                  <p className="mt-1 text-blue-700">
                    You'll need a valid library card from this system to complete registration.
                  </p>
                </div>
              </div>
            </div>
          )}

          <FormButton
            type="button"
            onClick={handleCitySelection}
            disabled={!currentCity || currentCity.id === 'default'}
            variant="primary"
            fullWidth
          >
            Continue with {currentCity?.name || 'Selected Library'}
          </FormButton>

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

  // Step 2: Registration Details
  return (
    <div className="max-w-md mx-auto">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Create Your Account
        </h2>
        <p className="text-gray-600">
          {currentCity?.name}
        </p>
        <button
          type="button"
          onClick={() => setStep('city')}
          className="text-sm text-red-600 hover:text-red-800 mt-1"
        >
          Change Library System
        </button>
      </div>

      {apiError && (
        <FormAlert
          type="error"
          message={apiError}
          onClose={() => setApiError(null)}
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormInput
          id="name"
          label="Full Name"
          type="text"
          value={formData.name}
          onChange={handleChange}
          error={errors.name}
          required
          name="name"
          autoComplete="name"
        />

        <FormInput
          id="email"
          label="Email Address"
          type="email"
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
          required
          name="email"
          autoComplete="email"
        />

        <FormInput
          id="libraryCardId"
          label="Library Card Number"
          type="text"
          value={formData.libraryCardId}
          onChange={handleChange}
          error={errors.libraryCardId}
          required
          name="libraryCardId"
          placeholder="Enter your library card number"
        />

        <FormInput
          id="password"
          label="Password"
          type="password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          required
          name="password"
          autoComplete="new-password"
        />

        <FormInput
          id="confirmPassword"
          label="Confirm Password"
          type="password"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          required
          name="confirmPassword"
          autoComplete="new-password"
        />

        <div className="grid grid-cols-2 gap-4">
          <FormInput
            id="city"
            label="City"
            type="text"
            value={formData.city}
            onChange={handleChange}
            error={errors.city}
            required
            name="city"
            autoComplete="address-level2"
          />

          <FormInput
            id="state"
            label="State"
            type="text"
            value={formData.state}
            onChange={handleChange}
            error={errors.state}
            required
            name="state"
            autoComplete="address-level1"
          />
        </div>

        <FormInput
          id="zipCode"
          label="ZIP Code"
          type="text"
          value={formData.zipCode}
          onChange={handleChange}
          error={errors.zipCode}
          required
          name="zipCode"
          autoComplete="postal-code"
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

        <div className="pt-4">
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

export default MultiTenantRegistrationForm;