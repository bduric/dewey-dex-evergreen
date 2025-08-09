import React from 'react';
import { render, screen } from '@testing-library/react';
import LoadingSpinner from '../LoadingSpinner';

describe('LoadingSpinner Component', () => {
  it('renders with default props', () => {
    render(<LoadingSpinner />);
    
    const spinner = screen.getByRole('status');
    expect(spinner).toBeInTheDocument();
    expect(spinner.querySelector('svg')).toHaveClass('w-8 h-8'); // medium size
    expect(spinner.querySelector('svg')).toHaveClass('text-red-600'); // red color
  });
  
  it('renders with small size', () => {
    render(<LoadingSpinner size="small" />);
    
    const spinner = screen.getByRole('status');
    expect(spinner.querySelector('svg')).toHaveClass('w-5 h-5');
  });
  
  it('renders with large size', () => {
    render(<LoadingSpinner size="large" />);
    
    const spinner = screen.getByRole('status');
    expect(spinner.querySelector('svg')).toHaveClass('w-12 h-12');
  });
  
  it('renders with white color', () => {
    render(<LoadingSpinner color="white" />);
    
    const spinner = screen.getByRole('status');
    expect(spinner.querySelector('svg')).toHaveClass('text-white');
  });
});