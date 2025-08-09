import React from 'react';
import { render, screen } from '@testing-library/react';
import { LoadingIndicator } from '../LoadingIndicator';

describe('LoadingIndicator', () => {
  it('renders basic loading state', () => {
    render(<LoadingIndicator message="Processing..." />);
    
    expect(screen.getByText('Processing...')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('shows progress when provided', () => {
    render(<LoadingIndicator message="Uploading..." progress={50} />);
    
    expect(screen.getByText('Uploading...')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    
    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveAttribute('aria-valuenow', '50');
  });

  it('shows estimated time when provided', () => {
    render(<LoadingIndicator message="Processing..." estimatedTime={30} />);
    
    expect(screen.getByText('Processing...')).toBeInTheDocument();
    expect(screen.getByText('Estimated time: 30 seconds')).toBeInTheDocument();
  });

  it('shows both progress and estimated time', () => {
    render(<LoadingIndicator message="Analyzing..." progress={75} estimatedTime={10} />);
    
    expect(screen.getByText('Analyzing...')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('Estimated time: 10 seconds')).toBeInTheDocument();
  });

  it('handles zero progress', () => {
    render(<LoadingIndicator message="Starting..." progress={0} />);
    
    expect(screen.getByText('Starting...')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('handles 100% progress', () => {
    render(<LoadingIndicator message="Almost done..." progress={100} />);
    
    expect(screen.getByText('Almost done...')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('formats time correctly for different durations', () => {
    const { rerender } = render(<LoadingIndicator message="Test" estimatedTime={1} />);
    expect(screen.getByText('Estimated time: 1 second')).toBeInTheDocument();

    rerender(<LoadingIndicator message="Test" estimatedTime={60} />);
    expect(screen.getByText('Estimated time: 1 minute')).toBeInTheDocument();

    rerender(<LoadingIndicator message="Test" estimatedTime={90} />);
    expect(screen.getByText('Estimated time: 1 minute 30 seconds')).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(<LoadingIndicator message="Loading..." progress={50} />);
    
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    
    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveAttribute('aria-valuemin', '0');
    expect(progressBar).toHaveAttribute('aria-valuemax', '100');
    expect(progressBar).toHaveAttribute('aria-valuenow', '50');
  });
});