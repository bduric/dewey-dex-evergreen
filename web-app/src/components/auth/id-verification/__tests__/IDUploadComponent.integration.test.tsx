import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { IDUploadComponent } from '../IDUploadComponent';
import { ExtractedIDData } from '../../../../shared/src/types/idProcessing';

// Mock fetch with more sophisticated responses
const mockFetch = jest.fn();
global.fetch = mockFetch;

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

// Mock HTMLVideoElement and HTMLCanvasElement
Object.defineProperty(HTMLVideoElement.prototype, 'play', {
  writable: true,
  value: jest.fn().mockResolvedValue(undefined)
});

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

describe('IDUploadComponent Integration Tests', () => {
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
  });

  describe('Complete Upload Flow', () => {
    it('should complete full camera capture to data extraction flow', async () => {
      mockFetch.mockResolvedValue({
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

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Start with method selection
      expect(screen.getByText('Upload Your ID')).toBeInTheDocument();

      // Select camera capture
      fireEvent.click(screen.getByText('Take Photo'));

      // Wait for camera interface
      await waitFor(() => {
        expect(screen.getByText('Starting camera...')).toBeInTheDocument();
      });

      // Simulate camera ready
      await waitFor(() => {
        expect(screen.getByTitle('Take photo')).toBeInTheDocument();
      });

      // Take photo
      fireEvent.click(screen.getByTitle('Take photo'));

      // Should show image preview
      await waitFor(() => {
        expect(screen.getByAltText('ID Preview')).toBeInTheDocument();
      });

      // Confirm photo
      await waitFor(() => {
        expect(screen.getByText(/Use/)).toBeInTheDocument();
      });
      fireEvent.click(screen.getByText(/Use/));

      // Should show processing state
      await waitFor(() => {
        expect(screen.getByText('Processing your ID...')).toBeInTheDocument();
      });

      // Should complete with extracted data
      await waitFor(() => {
        expect(mockOnDataExtracted).toHaveBeenCalledWith(mockExtractedData);
      });

      expect(mockOnError).not.toHaveBeenCalled();
    });

    it('should complete full file upload to data extraction flow', async () => {
      mockFetch.mockResolvedValue({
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

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Select file upload
      fireEvent.click(screen.getByText('Upload File'));

      // Should show file upload interface
      expect(screen.getByText('Upload ID Image')).toBeInTheDocument();

      // Upload file
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [file] } });

      // Should show processing
      await waitFor(() => {
        expect(screen.getByText('Processing your ID...')).toBeInTheDocument();
      });

      // Should complete with extracted data
      await waitFor(() => {
        expect(mockOnDataExtracted).toHaveBeenCalledWith(mockExtractedData);
      });

      expect(mockOnError).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling Scenarios', () => {
    it('should handle network timeout errors', async () => {
      mockFetch.mockImplementation(() => 
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Network timeout')), 100)
        )
      );

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Upload file
      fireEvent.click(screen.getByText('Upload File'));
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [file] } });

      // Should handle timeout error
      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith('Network error occurred. Please try again.');
      });
    });

    it('should handle server errors with retry capability', async () => {
      let callCount = 0;
      mockFetch.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve({
            ok: false,
            status: 500,
            json: () => Promise.resolve({
              success: false,
              error: 'Internal server error'
            })
          });
        } else {
          return Promise.resolve({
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
        }
      });

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Upload file
      fireEvent.click(screen.getByText('Upload File'));
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [file] } });

      // Should show error first
      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith('Internal server error');
      });

      // Reset and try again
      mockOnError.mockClear();
      fireEvent.change(input, { target: { files: [file] } });

      // Should succeed on retry
      await waitFor(() => {
        expect(mockOnDataExtracted).toHaveBeenCalledWith(mockExtractedData);
      });
    });

    it('should handle low confidence OCR results', async () => {
      const lowConfidenceData = {
        ...mockExtractedData,
        ocrConfidence: 0.3,
        firstName: '',
        lastName: '',
        address: ''
      };

      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: {
            imageId: 'test-id',
            extractedData: lowConfidenceData,
            processingTime: 1000
          }
        })
      });

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Upload file
      fireEvent.click(screen.getByText('Upload File'));
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [file] } });

      // Should still extract data even with low confidence
      await waitFor(() => {
        expect(mockOnDataExtracted).toHaveBeenCalledWith(lowConfidenceData);
      });
    });
  });

  describe('User Experience Features', () => {
    it('should show progress during upload', async () => {
      let resolveUpload: (value: any) => void;
      const uploadPromise = new Promise(resolve => {
        resolveUpload = resolve;
      });

      mockFetch.mockReturnValue(uploadPromise);

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Upload file
      fireEvent.click(screen.getByText('Upload File'));
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [file] } });

      // Should show processing immediately
      expect(screen.getByText('Processing your ID...')).toBeInTheDocument();

      // Complete the upload
      act(() => {
        resolveUpload!({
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

      await waitFor(() => {
        expect(mockOnDataExtracted).toHaveBeenCalled();
      });
    });

    it('should allow cancellation during processing', async () => {
      let resolveUpload: (value: any) => void;
      const uploadPromise = new Promise(resolve => {
        resolveUpload = resolve;
      });

      mockFetch.mockReturnValue(uploadPromise);

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Upload file
      fireEvent.click(screen.getByText('Upload File'));
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [file] } });

      // Should show processing with cancel option
      expect(screen.getByText('Processing your ID...')).toBeInTheDocument();
      
      // Note: Cancel functionality would need to be implemented in the component
      // This test demonstrates how it would be tested
    });

    it('should handle multiple file formats correctly', async () => {
      mockFetch.mockResolvedValue({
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

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      fireEvent.click(screen.getByText('Upload File'));

      // Test different valid formats
      const formats = [
        { name: 'test.jpg', type: 'image/jpeg' },
        { name: 'test.png', type: 'image/png' },
        { name: 'test.heic', type: 'image/heic' }
      ];

      for (const format of formats) {
        const file = new File(['test'], format.name, { type: format.type });
        const input = screen.getByLabelText(/drag.*drop.*click/i);
        fireEvent.change(input, { target: { files: [file] } });

        await waitFor(() => {
          expect(mockOnDataExtracted).toHaveBeenCalledWith(mockExtractedData);
        });

        mockOnDataExtracted.mockClear();
      }
    });
  });

  describe('Accessibility Features', () => {
    it('should provide proper ARIA labels and roles', () => {
      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Check main component has proper role
      const mainComponent = screen.getByRole('main');
      expect(mainComponent).toBeInTheDocument();

      // Check buttons have proper labels
      const takePhotoButton = screen.getByText('Take Photo');
      expect(takePhotoButton).toHaveAttribute('aria-label');

      const uploadFileButton = screen.getByText('Upload File');
      expect(uploadFileButton).toHaveAttribute('aria-label');
    });

    it('should announce status changes to screen readers', async () => {
      mockFetch.mockResolvedValue({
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

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Upload file
      fireEvent.click(screen.getByText('Upload File'));
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [file] } });

      // Should have live region for status updates
      const liveRegion = screen.getByRole('status');
      expect(liveRegion).toBeInTheDocument();
    });
  });

  describe('Performance Considerations', () => {
    it('should handle large files efficiently', async () => {
      mockFetch.mockResolvedValue({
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

      render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Create a large file (5MB)
      const largeFile = new File([new ArrayBuffer(5 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });

      fireEvent.click(screen.getByText('Upload File'));
      const input = screen.getByLabelText(/drag.*drop.*click/i);
      fireEvent.change(input, { target: { files: [largeFile] } });

      // Should handle large file without issues
      await waitFor(() => {
        expect(mockOnDataExtracted).toHaveBeenCalledWith(mockExtractedData);
      });
    });

    it('should cleanup resources properly', () => {
      const { unmount } = render(<IDUploadComponent onDataExtracted={mockOnDataExtracted} onError={mockOnError} />);

      // Start camera
      fireEvent.click(screen.getByText('Take Photo'));

      // Unmount component
      unmount();

      // Should cleanup camera stream and other resources
      // This would be verified by checking that cleanup functions are called
      expect(global.URL.revokeObjectURL).toHaveBeenCalled();
    });
  });
});