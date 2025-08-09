import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorDisplay } from '../ErrorDisplay';

describe('ErrorDisplay', () => {
  const mockOnRetry = jest.fn();
  const mockOnDismiss = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders error message', () => {
    render(<ErrorDisplay message="Something went wrong" />);
    
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('shows retry button when onRetry is provided', () => {
    render(<ErrorDisplay message="Upload failed" onRetry={mockOnRetry} />);
    
    expect(screen.getByText('Try Again')).toBeInTheDocument();
  });

  it('calls onRetry when retry button is clicked', () => {
    render(<ErrorDisplay message="Upload failed" onRetry={mockOnRetry} />);
    
    fireEvent.click(screen.getByText('Try Again'));
    
    expect(mockOnRetry).toHaveBeenCalled();
  });

  it('shows dismiss button when onDismiss is provided', () => {
    render(<ErrorDisplay message="Warning message" onDismiss={mockOnDismiss} />);
    
    expect(screen.getByText('Dismiss')).toBeInTheDocument();
  });

  it('calls onDismiss when dismiss button is clicked', () => {
    render(<ErrorDisplay message="Warning message" onDismiss={mockOnDismiss} />);
    
    fireEvent.click(screen.getByText('Dismiss'));
    
    expect(mockOnDismiss).toHaveBeenCalled();
  });

  it('shows both retry and dismiss buttons when both callbacks provided', () => {
    render(<ErrorDisplay message="Error occurred" onRetry={mockOnRetry} onDismiss={mockOnDismiss} />);
    
    expect(screen.getByText('Try Again')).toBeInTheDocument();
    expect(screen.getByText('Dismiss')).toBeInTheDocument();
  });

  it('renders different error types with appropriate styling', () => {
    const { rerender } = render(<ErrorDisplay message="Error" type="error" />);
    expect(screen.getByRole('alert')).toHaveClass('border-red-200');

    rerender(<ErrorDisplay message="Warning" type="warning" />);
    expect(screen.getByRole('alert')).toHaveClass('border-yellow-200');

    rerender(<ErrorDisplay message="Info" type="info" />);
    expect(screen.getByRole('alert')).toHaveClass('border-blue-200');
  });

  it('has proper accessibility attributes', () => {
    render(<ErrorDisplay message="Error message" />);
    
    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
  });

  it('handles long error messages', () => {
    const longMessage = 'This is a very long error message that should be displayed properly even when it contains a lot of text and might wrap to multiple lines.';
    
    render(<ErrorDisplay message={longMessage} />);
    
    expect(screen.getByText(longMessage)).toBeInTheDocument();
  });

  it('renders with custom title when provided', () => {
    render(<ErrorDisplay message="Details here" title="Custom Error Title" />);
    
    expect(screen.getByText('Custom Error Title')).toBeInTheDocument();
    expect(screen.getByText('Details here')).toBeInTheDocument();
  });
});