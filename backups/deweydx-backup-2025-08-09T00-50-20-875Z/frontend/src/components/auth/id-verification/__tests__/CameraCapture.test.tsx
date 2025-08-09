import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CameraCapture } from '../CameraCapture';

// Mock getUserMedia
const mockGetUserMedia = jest.fn();
Object.defineProperty(navigator, 'mediaDevices', {
  writable: true,
  value: {
    getUserMedia: mockGetUserMedia,
    enumerateDevices: jest.fn().mockResolvedValue([
      { kind: 'videoinput', deviceId: 'camera1' },
      { kind: 'videoinput', deviceId: 'camera2' }
    ])
  }
});

// Mock HTMLVideoElement play method
Object.defineProperty(HTMLVideoElement.prototype, 'play', {
  writable: true,
  value: jest.fn().mockResolvedValue(undefined)
});

// Mock HTMLCanvasElement toBlob method
Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
  writable: true,
  value: jest.fn((callback) => {
    const blob = new Blob(['test'], { type: 'image/jpeg' });
    callback(blob);
  })
});

describe('CameraCapture', () => {
  const mockOnCapture = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetUserMedia.mockResolvedValue({
      getTracks: () => [{ stop: jest.fn() }]
    });
  });

  it('renders camera interface', async () => {
    render(<CameraCapture onCapture={mockOnCapture} onCancel={mockOnCancel} />);
    
    expect(screen.getByText('Starting camera...')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(screen.getByText('Position your ID card within the frame. Make sure the text is clear and readable.')).toBeInTheDocument();
    });
  });

  it('shows camera switch button when multiple cameras available', async () => {
    render(<CameraCapture onCapture={mockOnCapture} onCancel={mockOnCancel} />);
    
    await waitFor(() => {
      expect(screen.getByTitle('Switch camera')).toBeInTheDocument();
    });
  });

  it('calls onCapture when photo is taken', async () => {
    render(<CameraCapture onCapture={mockOnCapture} onCancel={mockOnCancel} />);
    
    await waitFor(() => {
      expect(screen.getByTitle('Take photo')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('Take photo'));
    
    expect(mockOnCapture).toHaveBeenCalledWith(expect.any(Blob));
  });

  it('calls onCancel when cancel button is clicked', async () => {
    render(<CameraCapture onCapture={mockOnCapture} onCancel={mockOnCancel} />);
    
    await waitFor(() => {
      expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Cancel'));
    
    expect(mockOnCancel).toHaveBeenCalled();
  });

  it('handles camera access denied error', async () => {
    mockGetUserMedia.mockRejectedValue(new Error('NotAllowedError'));
    
    render(<CameraCapture onCapture={mockOnCapture} onCancel={mockOnCancel} />);
    
    await waitFor(() => {
      expect(screen.getByText(/Camera access denied/)).toBeInTheDocument();
    });
  });
});