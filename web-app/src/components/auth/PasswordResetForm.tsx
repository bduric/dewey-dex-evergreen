import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isValidPassword, ValidationErrors } from '../../utils/validation';
import FormInput from './FormInput';
import FormButton from './FormButton';
import FormAlert from './FormAlert';
import { api } from '../../services/api';

const PasswordResetForm: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  
  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isValidToken, setIsValidToken] = useState(true);

  // Validate token on component mount
  useEffect(() => {
    if (!token) {
      setIsValidToken(false);
      setApiError('Invalid or missing reset token. Please request a new password reset link.');
      return;
    }

    // Here you would typically validate the token with your backend
    // For now, we'll assume it's valid if it exists
    setIsValidToken(true);
  }, [token]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    
    // Password validation
    if (!isValidPassword(formData.password)) {
      setErrors((prev) => ({ 
        ...prev, 
        password: 'Password must be at least 8 characters with uppercase, lowercase, and number or special character' 
      }));
      return;
    }

    // Password match validation
    if (formData.password !== formData.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: 'Passwords do not match' }));
      return;
    }

    // Submit form data
    try {
      setIsLoading(true);
      
      // This endpoint would need to be implemented in your API
      await apiRequest('/auth/reset-password/confirm', {
        method: 'POST',
        data: {
          token,
          password: formData.password,
        },
      });
      
      setIsSuccess(true);
      
      // Redirect to login page after 3 seconds
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (error: any) {
      console.error('Password reset error:', error);
      if (error.error?.message) {
        setApiError(error.error.message);
      } else {
        setApiError('An error occurred while resetting your password. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!isValidToken) {
    return (
      <div className="max-w-md mx-auto">
        <FormAlert 
          type="error" 
          message="Invalid or expired reset token. Please request a new password reset link." 
        />
        <div className="mt-4 text-center">
          <button
            onClick={() => navigate('/login')}
            className="text-red-600 hover:text-red-800 font-medium"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="max-w-md mx-auto">
        <FormAlert 
          type="success" 
          message="Your password has been successfully reset. You will be redirected to the login page." 
        />
      </div>
    );
  }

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
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormInput
          id="password"
          label="New Password"
          type="password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          required
          autoComplete="new-password"
        />
        
        <FormInput
          id="confirmPassword"
          label="Confirm New Password"
          type="password"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          required
          autoComplete="new-password"
        />
        
        <div className="pt-2">
          <FormButton
            type="submit"
            disabled={isLoading}
            isLoading={isLoading}
            variant="primary"
            fullWidth
          >
            Reset Password
          </FormButton>
        </div>
      </form>
    </div>
  );
};

export default PasswordResetForm;

// Helper function for API requests
const apiRequest = async <T,>(
  endpoint: string,
  options: {
    method: string;
    data?: any;
  }
): Promise<T> => {
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
  
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: options.method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: options.data ? JSON.stringify(options.data) : undefined,
  });
  
  const data = await response.json();
  
  if (!response.ok) {
    throw data;
  }
  
  return data;
};