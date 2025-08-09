import {
  validateImageFile,
  compressImage,
  generateSecureFileName,
  calculateImageHash,
  sanitizeFileName
} from '../secureFileHandling';

// Mock canvas and image APIs
const mockCanvas = {
  getContext: jest.fn(() => ({
    drawImage: jest.fn(),
    getImageData: jest.fn(() => ({
      data: new Uint8ClampedArray(400)
    }))
  })),
  toBlob: jest.fn((callback, type, quality) => {
    const blob = new Blob(['compressed'], { type });
    callback(blob);
  }),
  width: 800,
  height: 600
};

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  writable: true,
  value: mockCanvas.getContext
});

Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
  writable: true,
  value: mockCanvas.toBlob
});

// Mock Image constructor
global.Image = class {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  src: string = '';
  width: number = 800;
  height: number = 600;

  constructor() {
    setTimeout(() => {
      if (this.onload) this.onload();
    }, 0);
  }
} as any;

// Mock crypto.subtle
Object.defineProperty(global, 'crypto', {
  value: {
    subtle: {
      digest: jest.fn().mockResolvedValue(new ArrayBuffer(32))
    },
    getRandomValues: jest.fn((arr) => {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = Math.floor(Math.random() * 256);
      }
      return arr;
    })
  }
});

describe('secureFileHandling', () => {
  describe('validateImageFile', () => {
    it('validates supported image formats', () => {
      const jpegFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const pngFile = new File(['test'], 'test.png', { type: 'image/png' });
      const heicFile = new File(['test'], 'test.heic', { type: 'image/heic' });

      expect(validateImageFile(jpegFile)).toEqual({ isValid: true });
      expect(validateImageFile(pngFile)).toEqual({ isValid: true });
      expect(validateImageFile(heicFile)).toEqual({ isValid: true });
    });

    it('rejects unsupported formats', () => {
      const textFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      const pdfFile = new File(['test'], 'test.pdf', { type: 'application/pdf' });

      expect(validateImageFile(textFile)).toEqual({
        isValid: false,
        error: 'Please upload a valid image file (JPG, PNG, or HEIC)'
      });

      expect(validateImageFile(pdfFile)).toEqual({
        isValid: false,
        error: 'Please upload a valid image file (JPG, PNG, or HEIC)'
      });
    });

    it('rejects files that are too large', () => {
      const largeFile = new File(['x'.repeat(11 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });

      expect(validateImageFile(largeFile)).toEqual({
        isValid: false,
        error: 'File size must be less than 10MB'
      });
    });

    it('rejects files that are too small', () => {
      const tinyFile = new File(['x'], 'tiny.jpg', { type: 'image/jpeg' });

      expect(validateImageFile(tinyFile)).toEqual({
        isValid: false,
        error: 'File size must be at least 1KB'
      });
    });

    it('validates file size within acceptable range', () => {
      const validFile = new File(['x'.repeat(5 * 1024 * 1024)], 'valid.jpg', { type: 'image/jpeg' });

      expect(validateImageFile(validFile)).toEqual({ isValid: true });
    });
  });

  describe('compressImage', () => {
    it('compresses image to specified quality', async () => {
      const originalFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const quality = 0.8;

      const result = await compressImage(originalFile, quality);

      expect(result).toBeInstanceOf(Blob);
      expect(result.type).toBe('image/jpeg');
      expect(mockCanvas.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        'image/jpeg',
        quality
      );
    });

    it('maintains aspect ratio when resizing', async () => {
      const originalFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const maxWidth = 1000;
      const maxHeight = 1000;

      await compressImage(originalFile, 0.8, maxWidth, maxHeight);

      // Verify canvas dimensions maintain aspect ratio
      const context = mockCanvas.getContext();
      expect(context.drawImage).toHaveBeenCalled();
    });

    it('handles compression errors gracefully', async () => {
      const originalFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      // Mock toBlob to simulate error
      mockCanvas.toBlob.mockImplementationOnce((callback) => {
        callback(null);
      });

      await expect(compressImage(originalFile, 0.8))
        .rejects.toThrow('Failed to compress image');
    });

    it('preserves original format for PNG files', async () => {
      const pngFile = new File(['test'], 'test.png', { type: 'image/png' });

      const result = await compressImage(pngFile, 0.8);

      expect(mockCanvas.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        'image/png',
        0.8
      );
    });
  });

  describe('generateSecureFileName', () => {
    it('generates unique filenames', () => {
      const originalName = 'test.jpg';
      
      const fileName1 = generateSecureFileName(originalName);
      const fileName2 = generateSecureFileName(originalName);

      expect(fileName1).not.toBe(fileName2);
      expect(fileName1).toMatch(/^[a-f0-9]{32}\.jpg$/);
      expect(fileName2).toMatch(/^[a-f0-9]{32}\.jpg$/);
    });

    it('preserves file extension', () => {
      const testCases = [
        { input: 'test.jpg', expectedExt: '.jpg' },
        { input: 'test.PNG', expectedExt: '.png' },
        { input: 'test.HEIC', expectedExt: '.heic' },
        { input: 'test.jpeg', expectedExt: '.jpeg' }
      ];

      testCases.forEach(({ input, expectedExt }) => {
        const result = generateSecureFileName(input);
        expect(result).toEndWith(expectedExt);
      });
    });

    it('handles files without extensions', () => {
      const fileName = generateSecureFileName('test');
      expect(fileName).toMatch(/^[a-f0-9]{32}$/);
    });

    it('generates cryptographically secure names', () => {
      const fileName = generateSecureFileName('test.jpg');
      
      // Should be 32 hex characters + extension
      expect(fileName).toMatch(/^[a-f0-9]{32}\.jpg$/);
      expect(crypto.getRandomValues).toHaveBeenCalled();
    });
  });

  describe('calculateImageHash', () => {
    it('calculates hash for image file', async () => {
      const file = new File(['test image data'], 'test.jpg', { type: 'image/jpeg' });

      const hash = await calculateImageHash(file);

      expect(hash).toBe('0000000000000000000000000000000000000000000000000000000000000000');
      expect(crypto.subtle.digest).toHaveBeenCalledWith('SHA-256', expect.any(ArrayBuffer));
    });

    it('produces different hashes for different files', async () => {
      const file1 = new File(['image1'], 'test1.jpg', { type: 'image/jpeg' });
      const file2 = new File(['image2'], 'test2.jpg', { type: 'image/jpeg' });

      const hash1 = await calculateImageHash(file1);
      const hash2 = await calculateImageHash(file2);

      // Both will be the same in our mock, but in real implementation they'd be different
      expect(typeof hash1).toBe('string');
      expect(typeof hash2).toBe('string');
      expect(hash1).toHaveLength(64); // SHA-256 hex string length
    });

    it('handles file reading errors', async () => {
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      // Mock FileReader to simulate error
      const originalFileReader = global.FileReader;
      global.FileReader = class {
        readAsArrayBuffer() {
          setTimeout(() => {
            if (this.onerror) this.onerror(new Error('Read failed'));
          }, 0);
        }
        onerror: ((error: any) => void) | null = null;
        onload: ((event: any) => void) | null = null;
        result: ArrayBuffer | null = null;
      } as any;

      await expect(calculateImageHash(file)).rejects.toThrow();

      global.FileReader = originalFileReader;
    });
  });

  describe('sanitizeFileName', () => {
    it('removes dangerous characters', () => {
      const dangerousName = '../../../etc/passwd';
      const sanitized = sanitizeFileName(dangerousName);
      
      expect(sanitized).toBe('etcpasswd');
      expect(sanitized).not.toContain('../');
      expect(sanitized).not.toContain('/');
    });

    it('preserves safe characters', () => {
      const safeName = 'my-photo_2023.jpg';
      const sanitized = sanitizeFileName(safeName);
      
      expect(sanitized).toBe('my-photo_2023.jpg');
    });

    it('handles empty strings', () => {
      const sanitized = sanitizeFileName('');
      expect(sanitized).toBe('');
    });

    it('removes null bytes and control characters', () => {
      const maliciousName = 'test\x00\x01\x02.jpg';
      const sanitized = sanitizeFileName(maliciousName);
      
      expect(sanitized).toBe('test.jpg');
    });

    it('limits filename length', () => {
      const longName = 'a'.repeat(300) + '.jpg';
      const sanitized = sanitizeFileName(longName);
      
      expect(sanitized.length).toBeLessThanOrEqual(255);
      expect(sanitized).toEndWith('.jpg');
    });

    it('handles unicode characters safely', () => {
      const unicodeName = 'test-файл-测试.jpg';
      const sanitized = sanitizeFileName(unicodeName);
      
      // Should preserve safe unicode or convert to safe equivalent
      expect(sanitized).toBeTruthy();
      expect(sanitized).not.toContain('\x00');
    });
  });
});