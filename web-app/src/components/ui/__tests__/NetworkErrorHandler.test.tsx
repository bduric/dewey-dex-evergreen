import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import NetworkErrorHandler from '../NetworkErrorHandler';

describe('NetworkErrorHandler', () => {
  // Mock timers
  beforeEach(() => {
    jest.useFakeTimers();
  });
  
  afterEach(() => {
    jest.useRealTimers();
  });
  
  test('renders children when there is no error', () => {
    render(
      <NetworkErrorHandler error={null} onRetry={jest.fn()}>
        <div data-testid="child">Child content</div>
      </NetworkErrorHandler>
    );
    
    expect(screen.getByTestId('child')).toBeInTheDocument();
  });
  
  test('renders error message when there is an error', () => {
    const error = new Error('Network error');
    
    render(
      <NetworkErrorHandler error={error} onRetry={jest.fn()}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    expect(screen.getByText('Network error')).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
  });
  
  test('formats network error messages', () => {
    const networkError = new TypeError('NetworkError when attempting to fetch resource');
    networkError.name = 'TypeError';
    
    render(
      <NetworkErrorHandler error={networkError} onRetry={jest.fn()}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    expect(screen.getByText('NetworkError when attempting to fetch resource')).toBeInTheDocument();
  });
  
  test('formats timeout error messages', () => {
    const timeoutError = new Error('Request timed out');
    timeoutError.name = 'AbortError';
    
    render(
      <NetworkErrorHandler error={timeoutError} onRetry={jest.fn()}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    expect(screen.getByText('Request timed out')).toBeInTheDocument();
  });
  
  test('calls onRetry when retry button is clicked', () => {
    const onRetry = jest.fn();
    const error = new Error('Test error');
    
    render(
      <NetworkErrorHandler error={error} onRetry={onRetry}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    fireEvent.click(screen.getByText('Retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  
  test('disables retry button when retrying', () => {
    const onRetry = jest.fn();
    const error = new Error('Test error');
    
    render(
      <NetworkErrorHandler error={error} onRetry={onRetry}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    // Click retry
    fireEvent.click(screen.getByText('Retry'));
    
    // Button should now be disabled and show "Retrying..."
    expect(screen.getByText('Retrying...')).toBeInTheDocument();
    expect(screen.getByText('Retrying...')).toBeDisabled();
    
    // Fast-forward timer
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    
    // Button should be enabled again
    expect(screen.getByText('Retry')).toBeInTheDocument();
    expect(screen.getByText('Retry')).not.toBeDisabled();
  });
  
  test('shows countdown timer when retrying', () => {
    const onRetry = jest.fn();
    const error = new Error('Test error');
    
    render(
      <NetworkErrorHandler error={error} onRetry={onRetry} retryInterval={2000}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    // Click retry
    fireEvent.click(screen.getByText('Retry'));
    
    // Should show countdown starting at 2
    expect(screen.getByText('Retrying in 2 seconds...')).toBeInTheDocument();
    
    // Advance timer by 1 second
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    
    // Should show countdown at 1
    expect(screen.getByText('Retrying in 1 seconds...')).toBeInTheDocument();
    
    // Advance timer to completion
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    
    // Countdown should be gone
    expect(screen.queryByText(/Retrying in/)).not.toBeInTheDocument();
  });
  
  test('shows max retries message after reaching limit', () => {
    const onRetry = jest.fn();
    const error = new Error('Test error');
    
    const { rerender } = render(
      <NetworkErrorHandler error={error} onRetry={onRetry} maxRetries={2}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    // First retry
    fireEvent.click(screen.getByText('Retry'));
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    
    // Second retry
    fireEvent.click(screen.getByText('Retry'));
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    
    // Update component to simulate retry count reaching max
    rerender(
      <NetworkErrorHandler error={error} onRetry={onRetry} maxRetries={2} retryCount={2}>
        <div>Child content</div>
      </NetworkErrorHandler>
    );
    
    // Should show max retries message
    expect(screen.getByText('Maximum retry attempts reached.')).toBeInTheDocument();
    
    // Should show reload page button
    expect(screen.getByText('Reload Page')).toBeInTheDocument();
  });
});