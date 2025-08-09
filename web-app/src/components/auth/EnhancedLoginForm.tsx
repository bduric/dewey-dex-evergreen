import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { validateLogin, ValidationErrors } from '../../utils/validation';
import FormInput from './FormInput';
import FormButton from './FormButton';
import FormAlert from './FormAlert';
import { api } from '../../services/api';

// Login methods
enum LoginMethod {
  EMAIL = 'email',
  LIBRARY_CARD = 'libraryCard'
}

const EnhancedLoginForm: React.FC = () => {
  const navigate = useNavigate();
  const [loginMethod, setLoginMethod] = useState<LoginMethod>(LoginMethod.EMAIL);
  
  // Email login form
  const [emailForm, setEmailForm] = useState({
    email: '',
    password: '',
  });
  
  // Library card login form
  const [libraryCardForm, setLibraryCardForm] = useState({
    libraryCardId: '',
    pin: '',
  });
  
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Handle email form changes
  const handleEmailFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEmailForm((prev) => ({ ...prev, [name]: value }));
    
    // Clear specific field error when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  // Handle library card form changes
  const handleLibraryCardFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLibraryCardForm((prev) => ({ ...prev, [name]: value }));
    
    // Clear specific field error when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  // Handle email login
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    // Validate form data
    const validationErrors = validateLogin({
      email: emailForm.email,
      password: emailForm.password,
    });

    if (validationErrors) {
      setErrors(validationErrors);
      return;
    }

    // Submit form data
    try {
      setIsLoading(true);
      const response = await api.auth.login(emailForm.email, emailForm.password);

      // Store token in localStorage
      localStorage.setItem('token', response.data.token);

      // Check if user has completed onboarding
      try {
        const userProfile = await api.user.getProfile();

        // If user has no interests set, redirect to onboarding
        if (!userProfile.data.user.interests || userProfile.data.user.interests.length === 0) {
          navigate('/onboarding');
        } else {
          // User has completed onboarding, redirect to home page
          navigate('/');
        }
      } catch (profileError) {
        // If there's an error fetching the profile, just redirect to home
        console.error('Error fetching user profile:', profileError);
        navigate('/');
      }
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.error?.message) {
        setApiError(error.error.message);
      } else {
        setApiError('Invalid email or password. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle library card login
  const handleLibraryCardLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    // Validate form data
    if (!libraryCardForm.libraryCardId || !libraryCardForm.pin) {
      setErrors({
        ...(libraryCardForm.libraryCardId ? {} : { libraryCardId: 'Library card ID is required' }),
        ...(libraryCardForm.pin ? {} : { pin: 'PIN is required' }),
      });
      return;
    }

    // Submit form data
    try {
      setIsLoading(true);
      const response = await api.auth.loginWithLibraryCard(
        libraryCardForm.libraryCardId, 
        libraryCardForm.pin
      );

      // Store token in localStorage
      localStorage.setItem('token', response.data.token);

      // Check if this is the first time the user is logging in with library card
      if (response.data.isFirstLogin) {
        // Redirect to complete profile setup
        navigate('/complete-profile', { 
          state: { libraryCardId: libraryCardForm.libraryCardId } 
        });
      } else {
        // Regular user, check for onboarding
        try {
          const userProfile = await api.user.getProfile();
          
          if (!userProfile.data.user.interests || userProfile.data.user.interests.length === 0) {
            navigate('/onboarding');
          } else {
            navigate('/');
          }
        } catch (profileError) {
          console.error('Error fetching user profile:', profileError);
          navigate('/');
        }
      }
    } catch (error: any) {
      console.error('Library card login error:', error);
      if (error.error?.message) {
        setApiError(error.error.message);
      } else {
        setApiError('Invalid library card ID or PIN. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle password reset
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
      } else {
        setApiError('An error occurred while sending the reset email. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Render forgot password form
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
            <p className="text-gray-400 mb-4">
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
              name="resetEmail"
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

  return (
    <div className="max-w-md mx-auto">
      <h2 className="text-2xl font-bold mb-6">Sign In</h2>

      {apiError && (
        <FormAlert
          type="error"
          message={apiError}
          onClose={() => setApiError(null)}
        />
      )}

      {/* Login method tabs */}
      <div className="flex mb-6 border-b border-gray-700">
        <button
          className={`py-2 px-4 font-medium text-sm ${
            loginMethod === LoginMethod.EMAIL
              ? 'text-red-600 border-b-2 border-red-600'
              : 'text-gray-400 hover:text-white'
          }`}
          onClick={() => {
            setLoginMethod(LoginMethod.EMAIL);
            setApiError(null);
            setErrors({});
          }}
        >
          Email
        </button>
        <button
          className={`py-2 px-4 font-medium text-sm ${
            loginMethod === LoginMethod.LIBRARY_CARD
              ? 'text-red-600 border-b-2 border-red-600'
              : 'text-gray-400 hover:text-white'
          }`}
          onClick={() => {
            setLoginMethod(LoginMethod.LIBRARY_CARD);
            setApiError(null);
            setErrors({});
          }}
        >
          Library Card
        </button>
      </div>

      {/* Email login form */}
      {loginMethod === LoginMethod.EMAIL && (
        <form onSubmit={handleEmailLogin} className="space-y-4">
          <FormInput
            id="email"
            label="Email Address"
            type="email"
            value={emailForm.email}
            onChange={handleEmailFormChange}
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
            value={emailForm.password}
            onChange={handleEmailFormChange}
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

          <div className="pt-2">
            <FormButton
              type="submit"
              disabled={isLoading}
              isLoading={isLoading}
              variant="primary"
              fullWidth
            >
              Sign In
            </FormButton>
          </div>
        </form>
      )}

      {/* Library card login form */}
      {loginMethod === LoginMethod.LIBRARY_CARD && (
        <form onSubmit={handleLibraryCardLogin} className="space-y-4">
          <FormInput
            id="libraryCardId"
            label="Library Card ID"
            type="text"
            value={libraryCardForm.libraryCardId}
            onChange={handleLibraryCardFormChange}
            error={errors.libraryCardId}
            placeholder="XXX-123456"
            required
            autoComplete="off"
            name="libraryCardId"
          />

          <FormInput
            id="pin"
            label="PIN / Password"
            type="password"
            value={libraryCardForm.pin}
            onChange={handleLibraryCardFormChange}
            error={errors.pin}
            required
            autoComplete="off"
            name="pin"
          />

          <div className="pt-2">
            <FormButton
              type="submit"
              disabled={isLoading}
              isLoading={isLoading}
              variant="primary"
              fullWidth
            >
              Sign In
            </FormButton>
          </div>
        </form>
      )}

      <div className="text-center mt-6">
        <p className="text-sm text-gray-400">
          Don't have an account?{' '}
          <a href="/register" className="text-red-600 hover:text-red-800 font-medium">
            Create Account
          </a>
        </p>
      </div>
    </div>
  );
};

export default EnhancedLoginForm;