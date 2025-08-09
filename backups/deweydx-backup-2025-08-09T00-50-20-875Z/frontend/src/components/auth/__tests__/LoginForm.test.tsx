import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import LoginForm from '../LoginForm';
import { api } from '../../../services/api';

// Mock the API
jest.mock('../../../services/api', () => ({
  api: {
    auth: {
      login: jest.fn(),
      resetPassword: jest.fn(),
    },
  },
}));

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock navigate
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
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

describe('LoginForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.clear();
  });

  const renderLoginForm = () => {
    return render(
      <Provider store={store}>
        <BrowserRouter>
          <LoginForm />
        </BrowserRouter>
      </Provider>
    );
  };

  test('renders login form with all fields', () => {
    renderLoginForm();
    
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
    expect(screen.getByText(/don't have an account/i)).toBeInTheDocument();
  });

  test('validates form fields on submission', async () => {
    renderLoginForm();
    
    // Submit empty form
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    
    // Check for validation errors
    await waitFor(() => {
      expect(screen.getByText(/please enter your email address/i)).toBeInTheDocument();
      expect(screen.getByText(/please enter your password/i)).toBeInTheDocument();
    });
  });

  test('submits form with valid data', async () => {
    // Mock successful login
    (api.auth.login as jest.Mock).mockResolvedValueOnce({
      data: {
        token: 'test-token',
        user: { id: '1', name: 'Test User', email: 'test@example.com' },
      },
    });
    
    renderLoginForm();
    
    // Fill form
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123!' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    
    // Check if API was called with correct data
    await waitFor(() => {
      expect(api.auth.login).toHaveBeenCalledWith('test@example.com', 'Password123!');
      expect(localStorageMock.getItem('token')).toBe('test-token');
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  test('shows error message on login failure', async () => {
    // Mock login failure
    (api.auth.login as jest.Mock).mockRejectedValueOnce({
      error: {
        message: 'Invalid email or password',
      },
    });
    
    renderLoginForm();
    
    // Fill form
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'WrongPassword' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    
    // Check for error message
    await waitFor(() => {
      expect(screen.getByText(/the email or password you entered is incorrect/i)).toBeInTheDocument();
    });
  });

  test('shows network error message on connection failure', async () => {
    // Mock network error
    (api.auth.login as jest.Mock).mockRejectedValueOnce({
      message: 'Network Error',
      code: 'NETWORK_ERROR',
    });
    
    renderLoginForm();
    
    // Fill form
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123!' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    
    // Check for network error message
    await waitFor(() => {
      expect(screen.getByText(/unable to connect to the server/i)).toBeInTheDocument();
    });
  });

  test('shows server error message on 500 error', async () => {
    // Mock server error
    (api.auth.login as jest.Mock).mockRejectedValueOnce({
      response: {
        status: 500,
      },
    });
    
    renderLoginForm();
    
    // Fill form
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123!' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    
    // Check for server error message
    await waitFor(() => {
      expect(screen.getByText(/our servers are experiencing issues/i)).toBeInTheDocument();
    });
  });

  test('shows forgot password form when clicking forgot password link', () => {
    renderLoginForm();
    
    // Click forgot password link
    fireEvent.click(screen.getByText(/forgot password/i));
    
    // Check if forgot password form is shown
    expect(screen.getByText(/reset your password/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your email address/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send reset instructions/i })).toBeInTheDocument();
  });

  test('submits forgot password form', async () => {
    // Mock successful password reset
    (api.auth.resetPassword as jest.Mock).mockResolvedValueOnce({});
    
    renderLoginForm();
    
    // Click forgot password link
    fireEvent.click(screen.getByText(/forgot password/i));
    
    // Fill email
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'test@example.com' },
    });
    
    // Submit form
    fireEvent.click(screen.getByRole('button', { name: /send reset instructions/i }));
    
    // Check if API was called with correct data
    await waitFor(() => {
      expect(api.auth.resetPassword).toHaveBeenCalledWith('test@example.com');
      expect(screen.getByText(/password reset instructions have been sent/i)).toBeInTheDocument();
    });
  });
});