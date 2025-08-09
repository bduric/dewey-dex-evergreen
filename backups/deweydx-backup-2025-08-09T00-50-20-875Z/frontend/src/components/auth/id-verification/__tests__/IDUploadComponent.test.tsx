import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { IDUploadComponent } from '../IDUploadComponent';
import { ExtractedIDData } from '../../../../shared/src/types/idProcessing';

// Mock fetch
global.fetch = jest.fn();

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

// Mock getUserMedia
const mockGetUserMedia = jest.fn();
Object.defineProperty(navigator, 'mediaDevices', {
  writable: true,
  value: {
    getUserMedia: mockGetUserMedia,
    enumerateDevices: jest.fn().mockResolvedValue([
      { kind: 'videoinput', deviceId: 'camera1' }
    ])
  }
});

// Mock HTMLVideoElement play method
Object.defineProperty(HTMLVideoElement.prototype, 'play', {
  writable: true,
  value: jest.fn().mockResolvedValue(undefined)
});

// Mock HTMLCanvasElement methods
Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
  writable: true,
  value: jest.fn((callback) => {
    const blob = new Blob(['test'], { type: 'image/jpeg' });
    callback(blob);
  })
});

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  writable: true,
  value: jest.fn(() => ({
    getImageData: jest.fn(() => ({
      data: new Uint8ClampedArray(400)
    })),
    drawImage: jest.fn()
  }))
});

describe('IDUploadComponent', () => {
  const mockOnDataExtracted = jest.fn();
  const mockOnError = jest.fn();

  const mockExtractedData: ExtractedIDData = {
    documentType: 'DRIVERS_LICENSE',
    firstName: 'John',
    lastName: 'Doe',
    fullName: 'John Doe',
    address: '123 Main St',
    city: 'Anytown',
    state: 'CA',
    zipCode: '12345',
    dateOfBirth: '1990-01-01',
    imageUrl: 'mock-url',
    ocrConfidence: 0.95
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetUserMedia.mockResolvedValue({
      getTracks: () => [{ stop: jest.fn() }]
    });
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        success: true,
        data: {
          imageId: 'test-id',
          extractedData: mockExtractedData,
          processingTime: 1000
        }
      })
    });
  });

  it('renders method selection initially', () => {
    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    expect(screen.getByText('Upload Your ID')).toBeInTheDocument();
    expect(screen.getByText('Take Photo')).toBeInTheDocument();
    expect(screen.getByText('Upload File')).toBeInTheDocument();
  });

  it('navigates to camera capture when take photo is selected', async () => {
    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    fireEvent.click(screen.getByText('Take Photo'));
    
    await waitFor(() => {
      expect(screen.getByText('Starting camera...')).toBeInTheDocument();
    });
  });

  it('navigates to file upload when upload file is selected', () => {
    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    fireEvent.click(screen.getByText('Upload File'));
    
    expect(screen.getByText('Upload ID Image')).toBeInTheDocument();
  });

  it('processes image and extracts data successfully', async () => {
    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    // Select file upload
    fireEvent.click(screen.getByText('Upload File'));
    
    // Create a mock file
    const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
    const input = screen.getByLabelText(/drag.*drop.*click/i);
    
    // Upload file
    fireEvent.change(input, { target: { files: [file] } });
    
    await waitFor(() => {
      expect(screen.getByText('Processing your ID...')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(mockOnDataExtracted).toHaveBeenCalledWith(mockExtractedData);
    });
  });

  it('handles OCR processing errors', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({
        success: false,
        error: 'OCR processing failed'
      })
    });

    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    // Select file upload
    fireEvent.click(screen.getByText('Upload File'));
    
    // Create a mock file
    const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
    const input = screen.getByLabelText(/drag.*drop.*click/i);
    
    // Upload file
    fireEvent.change(input, { target: { files: [file] } });
    
    await waitFor(() => {
      expect(mockOnError).toHaveBeenCalledWith('OCR processing failed');
    });
  });

  it('allows navigation back to method selection', async () => {
    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    // Navigate to camera capture
    fireEvent.click(screen.getByText('Take Photo'));
    
    await waitFor(() => {
      expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    // Cancel back to method selection
    fireEvent.click(screen.getByText('Cancel'));
    
    expect(screen.getByText('Upload Your ID')).toBeInTheDocument();
  });

  it('handles network errors during upload', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    // Select file upload
    fireEvent.click(screen.getByText('Upload File'));
    
    // Create a mock file
    const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
    const input = screen.getByLabelText(/drag.*drop.*click/i);
    
    // Upload file
    fireEvent.change(input, { target: { files: [file] } });
    
    await waitFor(() => {
      expect(mockOnError).toHaveBeenCalledWith('Network error occurred. Please try again.');
    });
  });

  it('validates file size and format', () => {
    render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);
    
    // Select file upload
    fireEvent.click(screen.getByText('Upload File'));
    
    // Try to upload invalid file
    const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
    const input = screen.getByLabelText(/drag.*drop.*click/i);
    
    fireEvent.change(input, { target: { files: [invalidFile] } });
    
    expect(mockOnError).toHaveBeenCalledWith('Please upload a valid image file (JPG, PNG, or HEIC)');
  });
});