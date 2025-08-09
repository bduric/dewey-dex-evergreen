import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ILSErrorHandler from '../ILSErrorHandler';

describe('ILSErrorHandler', () => {
  test('renders default error message when error is null', () => {
    render(<ILSErrorHandler error={null} />);
    
    expect(screen.getByText('An error occurred while connecting to the library system.')).toBeInTheDocument();
  });
  
  test('renders specific error message for ILS_CONNECTION_ERROR', () => {
    const error = {
      error: {
        code: 'ILS_CONNECTION_ERROR',
        message: 'Unable to connect to the library system.'
      }
    };
    
    render(<ILSErrorHandler error={error} />);
    
    expect(screen.getByText('Unable to connect to the library system.')).toBeInTheDocument();
    expect(screen.getByText('The library catalog system is currently unavailable. Please try again later.')).toBeInTheDocument();
  });
  
  test('renders specific error message for ILS_TIMEOUT_ERROR', () => {
    const error = {
      error: {
        code: 'ILS_TIMEOUT_ERROR',
        message: 'The library system is taking too long to respond.'
      }
    };
    
    render(<ILSErrorHandler error={error} />);
    
    expect(screen.getByText('The library system is taking too long to respond.')).toBeInTheDocument();
    expect(screen.getByText('This might be due to high traffic or maintenance. Please try again later.')).toBeInTheDocument();
  });
  
  test('renders specific error message for ILS_ITEM_NOT_FOUND', () => {
    const error = {
      error: {
        code: 'ILS_ITEM_NOT_FOUND',
        message: 'The requested item was not found in the library system.'
      }
    };
    
    render(<ILSErrorHandler error={error} />);
    
    expect(screen.getByText('The requested item was not found in the library system.')).toBeInTheDocument();
    expect(screen.getByText('The item may have been removed or its ID may have changed.')).toBeInTheDocument();
  });
  
  test('renders error code when available', () => {
    const error = {
      error: {
        code: 'ILS_CUSTOM_ERROR',
        message: 'Custom error message'
      }
    };
    
    render(<ILSErrorHandler error={error} />);
    
    expect(screen.getByText('Error code: ILS_CUSTOM_ERROR')).toBeInTheDocument();
  });
  
  test('renders string error message', () => {
    const error = 'Simple string error message';
    
    render(<ILSErrorHandler error={error} />);
    
    expect(screen.getByText('Simple string error message')).toBeInTheDocument();
  });
  
  test('renders Error object message', () => {
    const error = new Error('Error object message');
    
    render(<ILSErrorHandler error={error} />);
    
    expect(screen.getByText('Error object message')).toBeInTheDocument();
  });
  
  test('calls onRetry when retry button is clicked', () => {
    const onRetry = jest.fn();
    
    render(<ILSErrorHandler error="Test error" onRetry={onRetry} />);
    
    fireEvent.click(screen.getByText('Try Again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  
  test('does not render retry button when onRetry is not provided', () => {
    render(<ILSErrorHandler error="Test error" />);
    
    expect(screen.queryByText('Try Again')).not.toBeInTheDocument();
  });
  
  test('applies custom className', () => {
    render(<ILSErrorHandler error="Test error" className="custom-class" />);
    
    const container = screen.getByText('Test error').closest('.custom-class');
    expect(container).toBeInTheDocument();
  });
});