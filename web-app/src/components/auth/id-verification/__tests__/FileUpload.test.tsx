import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileUpload } from '../FileUpload';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { beforeEach } from 'vitest';
import { describe } from 'vitest';

// Mock file for testing
const createMockFile = (name: string, size: number, type: string): File => {
  const file = new File([''], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('FileUpload', () => {
  const mockOnFileSelected = jest.fn();
  const mockOnError = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders upload interface correctly', () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    expect(screen.getByText('Upload your ID')).toBeInTheDocument();
    expect(screen.getByText('Drag and drop your ID image, or click to browse')).toBeInTheDocument();
    expect(screen.getByText('Browse Files')).toBeInTheDocument();
    expect(screen.getByText('Supported formats: JPG, JPEG, PNG, HEIC')).toBeInTheDocument();
    expect(screen.getByText('Maximum size: 10MB')).toBeInTheDocument();
  });

  it('shows upload progress when uploading', () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
        isUploading={true}
        uploadProgress={50}
      />
    );

    expect(screen.getByText('Uploading...')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    
    const progressBar = screen.getByRole('progressbar', { hidden: true });
    expect(progressBar).toHaveStyle('width: 50%');
  });

  it('accepts valid file formats', async () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const validFile = createMockFile('test.jpg', 1024 * 1024, 'image/jpeg'); // 1MB
    const input = screen.getByRole('button', { name: /browse files/i }).parentElement?.querySelector('input[type="file"]');
    
    if (input) {
      Object.defineProperty(input, 'files', {
        value: [validFile],
        writable: false,
      });
      
      fireEvent.change(input);
      
      await waitFor(() => {
        expect(mockOnFileSelected).toHaveBeenCalledWith(validFile);
        expect(mockOnError).not.toHaveBeenCalled();
      });
    }
  });

  it('rejects files that are too large', async () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const largeFile = createMockFile('large.jpg', 15 * 1024 * 1024, 'image/jpeg'); // 15MB
    const input = screen.getByRole('button', { name: /browse files/i }).parentElement?.querySelector('input[type="file"]');
    
    if (input) {
      Object.defineProperty(input, 'files', {
        value: [largeFile],
        writable: false,
      });
      
      fireEvent.change(input);
      
      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(
          expect.stringContaining('File size must be less than 10MB')
        );
        expect(mockOnFileSelected).not.toHaveBeenCalled();
      });
    }
  });

  it('rejects unsupported file formats', async () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const invalidFile = createMockFile('test.pdf', 1024 * 1024, 'application/pdf');
    const input = screen.getByRole('button', { name: /browse files/i }).parentElement?.querySelector('input[type="file"]');
    
    if (input) {
      Object.defineProperty(input, 'files', {
        value: [invalidFile],
        writable: false,
      });
      
      fireEvent.change(input);
      
      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(
          expect.stringContaining('Unsupported file format')
        );
        expect(mockOnFileSelected).not.toHaveBeenCalled();
      });
    }
  });

  it('handles drag and drop correctly', async () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const validFile = createMockFile('test.png', 1024 * 1024, 'image/png');
    const dropZone = screen.getByText('Upload your ID').closest('div');
    
    if (dropZone) {
      // Simulate drag over
      fireEvent.dragOver(dropZone);
      expect(screen.getByText('Drop your ID here')).toBeInTheDocument();
      
      // Simulate drop
      const dropEvent = new Event('drop', { bubbles: true });
      Object.defineProperty(dropEvent, 'dataTransfer', {
        value: {
          files: [validFile]
        }
      });
      
      fireEvent(dropZone, dropEvent);
      
      await waitFor(() => {
        expect(mockOnFileSelected).toHaveBeenCalledWith(validFile);
      });
    }
  });

  it('shows selected file information and image preview', async () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const validFile = createMockFile('my-id.jpg', 2 * 1024 * 1024, 'image/jpeg'); // 2MB
    const input = screen.getByRole('button', { name: /browse files/i }).parentElement?.querySelector('input[type="file"]');
    
    if (input) {
      Object.defineProperty(input, 'files', {
        value: [validFile],
        writable: false,
      });
      
      fireEvent.change(input);
      
      await waitFor(() => {
        expect(screen.getByText('my-id.jpg')).toBeInTheDocument();
        expect(screen.getByText('2.0 MB')).toBeInTheDocument();
        expect(screen.getByText('Choose different file')).toBeInTheDocument();
      });
    }
  });

  it('shows image quality validation results', async () => {
    // Mock Image constructor and canvas context
    const mockImage = {
      onload: null as any,
      onerror: null as any,
      width: 1200,
      height: 800,
      src: ''
    };
    
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: jest.fn(() => ({
        drawImage: jest.fn(),
        getImageData: jest.fn(() => ({
          data: new Uint8ClampedArray(1200 * 800 * 4).fill(128) // Mock image data
        }))
      }))
    };

    global.Image = jest.fn(() => mockImage) as any;
    global.document.createElement = jest.fn((tagName) => {
      if (tagName === 'canvas') return mockCanvas;
      return document.createElement(tagName);
    });

    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const validFile = createMockFile('good-id.jpg', 2 * 1024 * 1024, 'image/jpeg');
    const input = screen.getByRole('button', { name: /browse files/i }).parentElement?.querySelector('input[type="file"]');
    
    if (input) {
      Object.defineProperty(input, 'files', {
        value: [validFile],
        writable: false,
      });
      
      fireEvent.change(input);
      
      // Simulate image load
      setTimeout(() => {
        if (mockImage.onload) {
          mockImage.onload();
        }
      }, 100);
      
      await waitFor(() => {
        expect(screen.getByText('Analyzing image quality...')).toBeInTheDocument();
      });
      
      await waitFor(() => {
        expect(screen.getByText(/Quality Score:/)).toBeInTheDocument();
      }, { timeout: 2000 });
    }
  });

  it('allows retry after file selection', async () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const validFile = createMockFile('test.jpg', 1024 * 1024, 'image/jpeg');
    const input = screen.getByRole('button', { name: /browse files/i }).parentElement?.querySelector('input[type="file"]');
    
    if (input) {
      Object.defineProperty(input, 'files', {
        value: [validFile],
        writable: false,
      });
      
      fireEvent.change(input);
      
      await waitFor(() => {
        expect(screen.getByText('Choose different file')).toBeInTheDocument();
      });
      
      // Click retry
      fireEvent.click(screen.getByText('Choose different file'));
      
      // Should show original upload interface
      expect(screen.getByText('Upload your ID')).toBeInTheDocument();
      expect(screen.queryByText('my-id.jpg')).not.toBeInTheDocument();
    }
  });

  it('shows quality warnings for poor images', async () => {
    // Mock a low-quality image
    const mockImage = {
      onload: null as any,
      onerror: null as any,
      width: 400, // Low resolution
      height: 300,
      src: ''
    };
    
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: jest.fn(() => ({
        drawImage: jest.fn(),
        getImageData: jest.fn(() => ({
          data: new Uint8ClampedArray(400 * 300 * 4).fill(30) // Dark image
        }))
      }))
    };

    global.Image = jest.fn(() => mockImage) as any;
    global.document.createElement = jest.fn((tagName) => {
      if (tagName === 'canvas') return mockCanvas;
      return document.createElement(tagName);
    });

    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
      />
    );

    const validFile = createMockFile('poor-quality.jpg', 1 * 1024 * 1024, 'image/jpeg');
    const input = screen.getByRole('button', { name: /browse files/i }).parentElement?.querySelector('input[type="file"]');
    
    if (input) {
      Object.defineProperty(input, 'files', {
        value: [validFile],
        writable: false,
      });
      
      fireEvent.change(input);
      
      // Simulate image load
      setTimeout(() => {
        if (mockImage.onload) {
          mockImage.onload();
        }
      }, 100);
      
      await waitFor(() => {
        expect(screen.getByText('Image quality could be improved')).toBeInTheDocument();
        expect(screen.getByText('Try better photo')).toBeInTheDocument();
      }, { timeout: 2000 });
    }
  });

  it('disables interaction when uploading', () => {
    render(
      <FileUpload
        onFileSelected={mockOnFileSelected}
        onError={mockOnError}
        isUploading={true}
      />
    );

    const browseButton = screen.getByText('Browse Files');
    expect(browseButton).toBeDisabled();
    
    const dropZone = screen.getByText('Uploading...').closest('div');
    expect(dropZone).toHaveClass('opacity-50', 'cursor-not-allowed');
  });
});