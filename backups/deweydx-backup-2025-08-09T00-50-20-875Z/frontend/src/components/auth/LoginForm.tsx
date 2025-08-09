import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setUser } from '../../store/slices/authSlice';
import { fetchMyList } from '../../store/slices/myListSlice';
import { validateLogin, ValidationErrors } from '../../utils/validation';
import FormInput from './FormInput'; // Make sure this path is correct
import FormButton from './FormButton';
import FormAlert from './FormAlert';
import { api } from '../../services/api';

console.log('LoginForm component loaded (top-level)');

const LoginForm: React.FC = () => {
  useEffect(() => {
    console.log('LoginForm mounted');
    return () => {
      console.log('LoginForm unmounted');
    };
  }, []);

  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [lastSubmissionTime, setLastSubmissionTime] = useState<number>(0);
  const errorRef = useRef<string | null>(null);

  // Debug effect to track apiError changes (only when it's actually set to a value)
  useEffect(() => {
    if (apiError) {
      console.log('apiError set to:', apiError);
      console.log('Stack trace when error was set:', new Error().stack);
    }
    // Removed automatic error clearing so error stays until dismissed
  }, [apiError]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    console.log('Input changed:', { name, value });
    setFormData((prev) => {
      const newState = { ...prev, [name]: value };
      console.log('New formData state:', newState);
      return newState;
    });
    // Clear specific field error when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
    // Don't clear API error when typing - let it persist until form submission or manual dismissal
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    try {
      console.log('handleSubmit called');

      const submissionTime = Date.now();
      setLastSubmissionTime(submissionTime);

      console.log('Form data:', { email: formData.email, password: formData.password ? '***' : 'empty' });

      // Clear any previous API errors before attempting login
      errorRef.current = null;
      setApiError(null);
      setIsLoading(true);

      console.log('Set loading to true, about to validate');

      // Validate form data
      const validationErrors = validateLogin({
        email: formData.email,
        password: formData.password,
      });

      console.log('Validation errors:', validationErrors);

      if (validationErrors) {
        console.log('Validation failed, setting errors:', validationErrors);
        setErrors(validationErrors);
        setIsLoading(false);
        return;
      }

      console.log('Validation passed, proceeding with login');

      // Submit form data
      try {
        console.log('Attempting login with:', { email: formData.email, password: '***' });
        const response = await api.auth.login(formData.email, formData.password);
        console.log('Login successful:', response);

        // Store token in localStorage
        localStorage.setItem('token', response.data.token);

        // Update Redux auth state
        dispatch(setUser({
          user: response.data.user,
          token: response.data.token
        }));

        // Fetch user's myList
        dispatch(fetchMyList());

        // Get the intended destination from location state (set by ProtectedRoute)
        const from = (location.state as any)?.from?.pathname || '/';

        // Check if user has completed onboarding by checking if they have interests set
        try {
          console.log('LoginForm: Fetching user profile to check onboarding status...');
          const userProfile = await api.user.getProfile();
          console.log('LoginForm: User profile response:', userProfile);
          console.log('LoginForm: User profile data:', userProfile.data);
          console.log('LoginForm: User interests:', userProfile.data?.interests);
          console.log('LoginForm: Interests length:', userProfile.data?.interests?.length);

          // If user has no interests set, redirect to onboarding with intended destination
          const hasInterests = userProfile.data?.interests && Array.isArray(userProfile.data.interests) && userProfile.data.interests.length > 0;
          console.log('LoginForm: Has interests check:', hasInterests);

          if (!hasInterests) {
            console.log('LoginForm: Redirecting to onboarding - no interests found');
            navigate('/onboarding', { state: { from: from } });
          } else {
            console.log('LoginForm: User has interests, redirecting to:', from);
            // User has completed onboarding, redirect to intended page or home
            navigate(from, { replace: true });
          }
        } catch (profileError) {
          // If there's an error fetching the profile, redirect to intended page or home
          console.error('LoginForm: Error fetching user profile:', profileError);
          console.log('LoginForm: Redirecting to home due to profile fetch error');
          navigate(from, { replace: true });
        }
      } catch (error: any) {
        // Do NOT navigate or reload on error; just show the error message
        console.error('Login error caught:', error);
        console.log('Error type:', typeof error);
        console.log('Error constructor:', error.constructor.name);
        console.log('Error details:', {
          errorMessage: error.error?.message,
          errorCode: error.error?.code,
          status: error.response?.status,
          message: error.message,
          fullError: error
        });

        // Handle different types of errors with more specific messaging
        let errorMessage = '';

        if (error.error?.message) {
          // Use the backend error message but enhance it for better UX
          const backendMessage = error.error.message;
          if (backendMessage.includes('Invalid email or password')) {
            errorMessage = 'The email or password you entered is incorrect. Please check your credentials and try again.';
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

        console.log('About to set error message:', errorMessage);
        console.log('Submission time:', submissionTime, 'Current time:', Date.now());

        // Use functional update to ensure the error is set correctly
        errorRef.current = errorMessage;
        console.log('Set errorRef.current to:', errorRef.current);

        setApiError(() => {
          console.log('Error state setter called with:', errorMessage);
          return errorMessage;
        });

        console.log('After setApiError call');
      } finally {
        setIsLoading(false);
      }
    } catch (outerError) {
      // Catch any unexpected errors in the handler itself
      console.error('Unexpected error in handleSubmit:', outerError);
      setApiError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (!resetEmail.trim()) {
      setErrors({ resetEmail: 'Email is required' });
      return;
    }

    try {
      setIsLoading(true);
      await api.auth.resetPassword(resetEmail);
      setResetEmailSent(true);
    } catch (error: any) {
      console.error('Password reset error:', error);
      if (error.error?.message) {
        setApiError(error.error.message);
      } else if (error.message?.includes('Network Error') || error.code === 'NETWORK_ERROR') {
        setApiError('Unable to connect to the server. Please check your internet connection and try again.');
      } else if (error.response?.status >= 500) {
        setApiError('Our servers are experiencing issues. Please try again in a few moments.');
      } else {
        setApiError('An error occurred while sending the reset email. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (showForgotPassword) {
    return (
      <div className="max-w-md mx-auto">
        <h2 className="text-2xl font-bold mb-6">Reset Your Password</h2>

        {apiError && (
          <FormAlert
            type="error"
            message={apiError}
            onClose={() => setApiError(null)}
          />
        )}

        {resetEmailSent ? (
          <div className="text-center">
            <FormAlert
              type="success"
              message="Password reset instructions have been sent to your email."
            />
            <button
              onClick={() => {
                setShowForgotPassword(false);
                setResetEmailSent(false);
                setResetEmail('');
              }}
              className="mt-4 text-red-600 hover:text-red-800 font-medium"
            >
              Return to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-gray-600 mb-4">
              Enter your email address and we'll send you instructions to reset your password.
            </p>

            <FormInput
              id="resetEmail"
              label="Email Address"
              type="email"
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value);
                if (errors.resetEmail) {
                  setErrors((prev) => {
                    const newErrors = { ...prev };
                    delete newErrors.resetEmail;
                    return newErrors;
                  });
                }
              }}
              error={errors.resetEmail}
              placeholder="your@email.com"
              required
              autoComplete="email"
              name="resetEmail" // <--- ADDED THIS LINE!
            />

            <div className="pt-2 flex space-x-4">
              <FormButton
                type="button"
                variant="outline"
                onClick={() => setShowForgotPassword(false)}
              >
                Cancel
              </FormButton>

              <FormButton
                type="submit"
                disabled={isLoading}
                isLoading={isLoading}
                variant="primary"
                fullWidth
              >
                Send Reset Instructions
              </FormButton>
            </div>
          </form>
        )}
      </div>
    );
  }

  // Debug logging
  console.log('LoginForm render - apiError:', apiError, 'errorRef:', errorRef.current, 'isLoading:', isLoading);

  // Use the error from state or ref as backup
  const displayError = apiError || errorRef.current;

  return (
    <div className="max-w-md mx-auto">
      <h2 className="text-2xl font-bold mb-6">Sign In</h2>

      {displayError && (
        <FormAlert
          key="login-error"
          type="error"
          message={displayError}
          onClose={() => {
            console.log('FormAlert onClose called');
            errorRef.current = null;
            setApiError(null);
          }}
        />
      )}

      {/* Add helpful context for users */}
      <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
        <div className="flex items-start">
          <svg className="h-5 w-5 text-blue-400 mt-0.5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
          <div className="text-sm text-blue-800">
            <p className="font-medium">Sign in with your library account</p>
            <p className="mt-1">Use the same email and password you created when registering with your library card.</p>
          </div>
        </div>
      </div>

      <form className="space-y-4">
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
            onClick={() => setShowForgotPassword(true)}
            className="text-sm text-red-600 hover:text-red-800"
          >
            Forgot password?
          </button>
        </div>

        <div className="pt-2 space-y-2">
          <button
            type="button"
            disabled={isLoading}
            className="w-full px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors disabled:opacity-50"
            onClick={async (e) => {
              try {
                await handleSubmit(e);
              } catch (err) {
                console.error('Top-level button click error:', err);
                setApiError('An unexpected error occurred. Please try again.');
                setIsLoading(false);
              }
            }}
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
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

export default LoginForm;