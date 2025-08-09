import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ImagePreview } from '../ImagePreview';

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

// Mock HTMLCanvasElement getContext
const mockGetContext = jest.fn(() => ({
  getImageData: jest.fn(() => ({
    data: new Uint8ClampedArray(400) // Mock image data
  })),
  drawImage: jest.fn()
}));

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  writable: true,
  value: mockGetContext
});

describe('ImagePreview', () => {
  const mockOnConfirm = jest.fn();
  const mockOnRetake = jest.fn();
  const mockBlob = new Blob(['test'], { type: 'image/jpeg' });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders image preview', () => {
    render(<ImagePreview imageBlob={mockBlob} onConfirm={mockOnConfirm} onRetake={mockOnRetake} />);
    
    expect(screen.getByAltText('ID Preview')).toBeInTheDocument();
    expect(screen.getByText('Review your ID photo. Make sure all text is clear and readable.')).toBeInTheDocument();
  });

  it('shows analyzing state initially', () => {
    render(<ImagePreview imageBlob={mockBlob} onConfirm={mockOnConfirm} onRetake={mockOnRetake} />);
    
    expect(screen.getByText('Analyzing image quality...')).toBeInTheDocument();
  });

  it('calls onConfirm when use photo button is clicked', async () => {
    render(<ImagePreview imageBlob={mockBlob} onConfirm={mockOnConfirm} onRetake={mockOnRetake} />);
    
    await waitFor(() => {
      expect(screen.getByText(/Use/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Use/));
    
    expect(mockOnConfirm).toHaveBeenCalled();
  });

  it('calls onRetake when retake button is clicked', async () => {
    render(<ImagePreview imageBlob={mockBlob} onConfirm={mockOnConfirm} onRetake={mockOnRetake} />);
    
    await waitFor(() => {
      expect(screen.getByText('Retake Photo')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Retake Photo'));
    
    expect(mockOnRetake).toHaveBeenCalled();
  });

  it('displays quality assessment after analysis', async () => {
    render(<ImagePreview imageBlob={mockBlob} onConfirm={mockOnConfirm} onRetake={mockOnRetake} />);
    
    await waitFor(() => {
      expect(screen.getByText('Quality Score')).toBeInTheDocument();
    });
  });
});