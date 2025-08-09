import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setUser } from '../../store/slices/authSlice';
import { fetchMyList } from '../../store/slices/myListSlice';
import { useCity } from '../../contexts/CityContext';
import CitySelector from '../common/CitySelector';
import FormInput from './FormInput';
import FormButton from './FormButton';
import FormAlert from './FormAlert';
import { validateLogin, ValidationErrors } from '../../utils/validation';
import { api } from '../../services/api';

const MultiTenantLoginForm: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { currentCityId, currentCity, switchCity } = useCity();
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showCitySelector, setShowCitySelector] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Check for success message from registration
  useEffect(() => {
    const state = location.state as any;
    if (state?.message) {
      setSuccessMessage(state.message);
      if (state.cityId && state.cityId !== currentCityId) {
        switchCity(state.cityId);
      }
    }
  }, [location.state, currentCityId, switchCity]);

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
    
    // Clear API error when user starts typing
    if (apiError) {
      setApiError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setIsLoading(true);

    try {
      // Validate form data
      const validationErrors = validateLogin(formData);
      if (validationErrors) {
        setErrors(validationErrors);
        setIsLoading(false);
        return;
      }

      // Attempt login
      const response = await api.auth.login(formData.email, formData.password);
      
      // Store token
      localStorage.setItem('token', response.data.token);

      // Update Redux auth state
      dispatch(setUser({
        user: response.data.user,
        token: response.data.token
      }));

      // Check if user has a registered city and switch to it
      const userCityId = response.data.user?.cityId || response.data.user?.city_id;
      if (userCityId && userCityId !== currentCityId) {
        console.log(`Switching to user's registered city: ${userCityId}`);
        switchCity(userCityId);
      }

      // Fetch user's data
      dispatch(fetchMyList());

      // Check onboarding status
      try {
        const userProfile = await api.user.getProfile();
        const hasInterests = userProfile.data?.interests && 
                           Array.isArray(userProfile.data.interests) && 
                           userProfile.data.interests.length > 0;

        const from = (location.state as any)?.from?.pathname || '/';
        
        if (!hasInterests) {
          navigate('/onboarding', { state: { from: from } });
        } else {
          navigate(from, { replace: true });
        }
      } catch (profileError) {
        console.error('Error fetching user profile:', profileError);
        const from = (location.state as any)?.from?.pathname || '/';
        navigate(from, { replace: true });
      }

    } catch (error: any) {
      console.error('Login error:', error);
      
      let errorMessage = '';
      if (error.error?.message) {
        const backendMessage = error.error.message;
        if (backendMessage.includes('Invalid email or password')) {
          errorMessage = 'The email or password you entered is incorrect. Please check your credentials and try again.';
        } else if (backendMessage.includes('User not found in this library system')) {
          errorMessage = `This account is not registered with ${currentCity?.name}. Please select the correct library system or create a new account.`;
          setShowCitySelector(true);
        } else {
          errorMessage = backendMessage;
        }
      } else if (error.message?.includes('Network Error') || error.code === 'NETWORK_ERROR') {
        errorMessage = 'Unable to connect to the server. Please check your internet connection and try again.';
      } else if (error.response?.status === 429) {
        errorMessage = 'Too many login attempts. Please wait a few minutes before trying again.';
      } else if (error.response?.status >= 500) {
        errorMessage = 'Our servers are experiencing issues. Please try again in a few moments.';
      } else {
        errorMessage = 'Login failed. Please check your email and password and try again.';
      }

      setApiError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Welcome Back
        </h2>
        <p className="text-gray-600">
          Sign in to {currentCity?.name || 'your library account'}
        </p>
      </div>

      {successMessage && (
        <FormAlert
          type="success"
          message={successMessage}
          onClose={() => setSuccessMessage(null)}
        />
      )}

      {apiError && (
        <FormAlert
          type="error"
          message={apiError}
          onClose={() => setApiError(null)}
        />
      )}

      {/* City Selector - shown when there's a city-related error */}
      {showCitySelector && (
        <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
          <div className="flex items-start mb-3">
            <svg className="h-5 w-5 text-yellow-400 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <div className="text-sm">
              <p className="font-medium text-yellow-800">
                Wrong Library System?
              </p>
              <p className="mt-1 text-yellow-700">
                Select the library system where you created your account.
              </p>
            </div>
          </div>
          <CitySelector showLabel={false} className="w-full" />
        </div>
      )}

      {/* Library Context Info */}
      <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
        <div className="flex items-start">
          <svg className="h-5 w-5 text-blue-400 mt-0.5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
          <div className="text-sm text-blue-800">
            <p className="font-medium">Signing in to {currentCity?.name}</p>
            <p className="mt-1">
              Use the email and password from your library account.
              {currentCity?.id !== 'default' && (
                <button
                  type="button"
                  onClick={() => setShowCitySelector(!showCitySelector)}
                  className="ml-2 text-blue-600 hover:text-blue-800 underline"
                >
                  Wrong library?
                </button>
              )}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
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

        <FormInput
          id="password"
          label="Password"
          type="password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          required
          autoComplete="current-password"
          name="password"
        />

        <div className="flex justify-end">
          <button
            type="button"
            className="text-sm text-red-600 hover:text-red-800"
          >
            Forgot password?
          </button>
        </div>

        <div className="pt-2">
          <FormButton
            type="submit"
            disabled={isLoading}
            isLoading={isLoading}
            variant="primary"
            fullWidth
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </FormButton>
        </div>

        <div className="text-center mt-4">
          <p className="text-sm text-gray-600">
            Don't have an account?{' '}
            <a href="/register" className="text-red-600 hover:text-red-800 font-medium">
              Create Account
            </a>
          </p>
        </div>
      </form>
    </div>
  );
};

export default MultiTenantLoginForm;