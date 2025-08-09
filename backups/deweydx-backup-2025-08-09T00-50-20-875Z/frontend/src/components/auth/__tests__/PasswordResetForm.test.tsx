import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import PasswordResetForm from '../PasswordResetForm';

// Mock fetch
global.fetch = jest.fn();

// Mock navigate
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams({ token: 'valid-token' })],
}));

const mockStore = configureStore([]);
const store = mockStore({
  auth: {
    user: null,
    token: null,
    isAuthenticated: false,
    loading: false,
    error: null,
  },
});

describe('PasswordResetForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      })
    );
  });

  const renderPasswordResetForm = () => {
    return render(
      <Provider store={store}>
        <BrowserRouter>
          <PasswordResetForm />
        </BrowserRouter>
      </Provider>
    );
  };

  test('renders password reset form with all fields', () => {
    renderPasswordResetForm();
    
    expect(screen.getByLabelText(/new password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm new password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reset password/i })).toBeInTheDocument();
  });

  test('validates password strength', async () => {
    renderPasswordResetForm();
    
    // Fill form with weak password
    fireEvent.change(screen.getByLabelText(/new password/i), {
      target: { value: 'weak' },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: 'weak' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));
    
    // Check for password strength error
    await waitFor(() => {
      expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
    });
  });

  test('validates password match', async () => {
    renderPasswordResetForm();
    
    // Fill form with mismatched passwords
    fireEvent.change(screen.getByLabelText(/new password/i), {
      target: { value: 'StrongPassword1!' },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: 'DifferentPassword1!' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));
    
    // Check for password match error
    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    });
  });

  test('submits form with valid data', async () => {
    renderPasswordResetForm();
    
    // Fill form
    fireEvent.change(screen.getByLabelText(/new password/i), {
      target: { value: 'StrongPassword1!' },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: 'StrongPassword1!' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));
    
    // Check if fetch was called with correct data
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/reset-password/confirm'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            token: 'valid-token',
            password: 'StrongPassword1!',
          }),
        })
      );
      expect(screen.getByText(/password has been successfully reset/i)).toBeInTheDocument();
    });
    
    // Check if redirect happens after success
    jest.advanceTimersByTime(3000);
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  test('shows error message on reset failure', async () => {
    // Mock reset failure
    (global.fetch as jest.Mock).mockImplementation(() =>
      Promise.resolve({
        ok: false,
        json: () => Promise.resolve({
          error: {
            message: 'Invalid or expired token',
          },
        }),
      })
    );
    
    renderPasswordResetForm();
    
    // Fill form
    fireEvent.change(screen.getByLabelText(/new password/i), {
      target: { value: 'StrongPassword1!' },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: 'StrongPassword1!' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));
    
    // Check for error message
    await waitFor(() => {
      expect(screen.getByText(/invalid or expired token/i)).toBeInTheDocument();
    });
  });

  test('handles invalid token', async () => {
    // Mock invalid token
    jest.spyOn(URLSearchParams.prototype, 'get').mockReturnValue(null);
    
    renderPasswordResetForm();
    
    // Check for invalid token message
    expect(screen.getByText(/invalid or expired reset token/i)).toBeInTheDocument();
    expect(screen.getByText(/return to login/i)).toBeInTheDocument();
  });
});