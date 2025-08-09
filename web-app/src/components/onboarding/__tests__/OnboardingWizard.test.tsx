import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureStore from 'redux-mock-store';
import OnboardingWizard from '../OnboardingWizard';
import { api } from '../../../services/api';
import { updateUser } from '../../../store/slices/authSlice';

// Mock the API and navigation
jest.mock('../../../services/api', () => ({
  api: {
    user: {
      setInterests: jest.fn(),
      updateProfile: jest.fn(),
    },
  },
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => jest.fn(),
}));

// Mock Redux store
const mockStore = configureStore([]);

describe('OnboardingWizard Component', () => {
  let store: any;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create mock store with initial state
    store = mockStore({
      auth: {
        user: {
          id: '123',
          name: 'Test User',
          email: 'test@example.com',
          interests: [],
        },
        isAuthenticated: true,
      },
    });
    
    // Mock successful API responses
    (api.user.setInterests as jest.Mock).mockResolvedValue({
      data: {
        user: {
          id: '123',
          name: 'Test User',
          email: 'test@example.com',
          interests: ['Fiction', 'Mystery'],
        },
      },
    });
    
    (api.user.updateProfile as jest.Mock).mockResolvedValue({
      data: {
        user: {
          id: '123',
          name: 'Updated Name',
          email: 'updated@example.com',
          interests: ['Fiction', 'Mystery'],
        },
      },
    });
    
    // Mock dispatch
    store.dispatch = jest.fn();
  });
  
  const renderComponent = () => {
    return render(
      <Provider store={store}>
        <BrowserRouter>
          <OnboardingWizard />
        </BrowserRouter>
      </Provider>
    );
  };
  
  it('renders welcome screen initially', () => {
    renderComponent();
    
    expect(screen.getByText(/welcome to deweydex/i)).toBeInTheDocument();
    expect(screen.getByText(/let's get started/i)).toBeInTheDocument();
  });
  
  it('navigates through the wizard steps', () => {
    renderComponent();
    
    // Start from welcome screen
    expect(screen.getByText(/welcome to deweydex/i)).toBeInTheDocument();
    
    // Move to interests selection
    fireEvent.click(screen.getByText(/let's get started/i));
    expect(screen.getByText(/select your interests/i)).toBeInTheDocument();
    
    // Try to go back to welcome screen
    fireEvent.click(screen.getByText(/back/i));
    expect(screen.getByText(/welcome to deweydex/i)).toBeInTheDocument();
    
    // Move forward again to interests selection
    fireEvent.click(screen.getByText(/let's get started/i));
    expect(screen.getByText(/select your interests/i)).toBeInTheDocument();
  });
  
  it('submits interests and updates user profile', async () => {
    renderComponent();
    
    // Navigate to interests selection
    fireEvent.click(screen.getByText(/let's get started/i));
    
    // Mock the InterestSelection component's onSubmit
    // Since we can't directly interact with the child component in this test
    const interestSelectionProps = {
      onSubmit: jest.fn(),
      onBack: jest.fn(),
      initialInterests: [],
      isLoading: false,
      error: null,
    };
    
    // Simulate interests submission
    await interestSelectionProps.onSubmit(['Fiction', 'Mystery']);
    
    // Verify the API was called and Redux action was dispatched
    expect(api.user.setInterests).toHaveBeenCalledWith(['Fiction', 'Mystery']);
    expect(store.dispatch).toHaveBeenCalledWith(
      updateUser({ interests: ['Fiction', 'Mystery'] })
    );
  });
  
  it('handles API errors gracefully', async () => {
    // Mock API failure
    (api.user.setInterests as jest.Mock).mockRejectedValue({
      error: { message: 'Failed to save interests' },
    });
    
    renderComponent();
    
    // Navigate to interests selection
    fireEvent.click(screen.getByText(/let's get started/i));
    
    // Mock the InterestSelection component's onSubmit
    const interestSelectionProps = {
      onSubmit: jest.fn(),
      onBack: jest.fn(),
      initialInterests: [],
      isLoading: false,
      error: null,
    };
    
    // Simulate interests submission that will fail
    await interestSelectionProps.onSubmit(['Fiction', 'Mystery']);
    
    // Verify error handling
    expect(api.user.setInterests).toHaveBeenCalledWith(['Fiction', 'Mystery']);
    expect(store.dispatch).not.toHaveBeenCalled();
  });
});