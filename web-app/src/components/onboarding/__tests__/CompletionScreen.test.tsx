import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import CompletionScreen from '../CompletionScreen';

// Mock Redux store
const mockStore = configureStore([]);

describe('CompletionScreen Component', () => {
  let store: any;
  const mockOnComplete = jest.fn();
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create mock store with initial state
    store = mockStore({
      auth: {
        user: {
          id: '123',
          name: 'Test User',
          email: 'test@example.com',
          interests: ['Fiction', 'Mystery'],
        },
      },
    });
  });
  
  it('renders completion message with user name', () => {
    render(
      <Provider store={store}>
        <CompletionScreen onComplete={mockOnComplete} />
      </Provider>
    );
    
    expect(screen.getByText(/you're all set/i)).toBeInTheDocument();
    expect(screen.getByText(/thanks, test user/i)).toBeInTheDocument();
    expect(screen.getByText(/start exploring/i)).toBeInTheDocument();
  });
  
  it('calls onComplete when button is clicked', () => {
    render(
      <Provider store={store}>
        <CompletionScreen onComplete={mockOnComplete} />
      </Provider>
    );
    
    fireEvent.click(screen.getByText(/start exploring/i));
    expect(mockOnComplete).toHaveBeenCalledTimes(1);
  });
  
  it('displays next steps information', () => {
    render(
      <Provider store={store}>
        <CompletionScreen onComplete={mockOnComplete} />
      </Provider>
    );
    
    expect(screen.getByText(/what's next\?/i)).toBeInTheDocument();
    expect(screen.getByText(/explore your personalized recommendations/i)).toBeInTheDocument();
    expect(screen.getByText(/try the conversational ai search/i)).toBeInTheDocument();
    expect(screen.getByText(/create your personal list/i)).toBeInTheDocument();
  });
  
  it('handles case when user is null', () => {
    // Create store with null user
    const storeWithNullUser = mockStore({
      auth: {
        user: null,
      },
    });
    
    render(
      <Provider store={storeWithNullUser}>
        <CompletionScreen onComplete={mockOnComplete} />
      </Provider>
    );
    
    // Should still render but with generic text
    expect(screen.getByText(/you're all set/i)).toBeInTheDocument();
    expect(screen.getByText(/thanks, there/i)).toBeInTheDocument();
  });
});