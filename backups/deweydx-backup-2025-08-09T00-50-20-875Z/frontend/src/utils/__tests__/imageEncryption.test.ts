/**
 * Tests for image encryption utilities
 */

import {
  generateEncryptionKey,
  exportKey,
  importKey,
  generateKeyId,
  encryptImage,
  decryptImage,
  clearEncryptionKey,
  fileToArrayBuffer,
  arrayBufferToBlob,
  isEncryptionSupported,
  validateEncryptionData
} from '../imageEncryption';

// Mock crypto API for testing
const mockCrypto = {
  subtle: {
    generateKey: jest.fn(),
    exportKey: jest.fn(),
    importKey: jest.fn(),
    encrypt: jest.fn(),
    decrypt: jest.fn()
  },
  getRandomValues: jest.fn()
};

// Mock sessionStorage
const mockSessionStorage = {
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn()
};

// Setup mocks
beforeAll(() => {
  Object.defineProperty(window, 'crypto', {
    value: mockCrypto,
    writable: true
  });
  
  Object.defineProperty(window, 'sessionStorage', {
    value: mockSessionStorage,
    writable: true
  });
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('imageEncryption', () => {
  describe('isEncryptionSupported', () => {
    it('should return true when crypto.subtle is available', () => {
      expect(isEncryptionSupported()).toBe(true);
    });

    it('should return false when crypto.subtle is not available', () => {
      const originalCrypto = window.crypto;
      (window as any).crypto = undefined;
      
      expect(isEncryptionSupported()).toBe(false);
      
      window.crypto = originalCrypto;
    });
  });

  describe('generateEncryptionKey', () => {
    it('should generate an AES-GCM key', async () => {
      const mockKey = { type: 'secret' };
      mockCrypto.subtle.generateKey.mockResolvedValue(mockKey);

      const key = await generateEncryptionKey();

      expect(mockCrypto.subtle.generateKey).toHaveBeenCalledWith(
        {
          name: 'AES-GCM',
          length: 256
        },
        true,
        ['encrypt', 'decrypt']
      );
      expect(key).toBe(mockKey);
    });

    it('should throw error when key generation fails', async () => {
      mockCrypto.subtle.generateKey.mockRejectedValue(new Error('Generation failed'));

      await expect(generateEncryptionKey()).rejects.toThrow('Failed to generate encryption key');
    });
  });

  describe('exportKey', () => {
    it('should export key as raw ArrayBuffer', async () => {
      const mockKey = { type: 'secret' };
      const mockExportedKey = new ArrayBuffer(32);
      mockCrypto.subtle.exportKey.mockResolvedValue(mockExportedKey);

      const exported = await exportKey(mockKey as any);

      expect(mockCrypto.subtle.exportKey).toHaveBeenCalledWith('raw', mockKey);
      expect(exported).toBe(mockExportedKey);
    });

    it('should throw error when export fails', async () => {
      const mockKey = { type: 'secret' };
      mockCrypto.subtle.exportKey.mockRejectedValue(new Error('Export failed'));

      await expect(exportKey(mockKey as any)).rejects.toThrow('Failed to export encryption key');
    });
  });

  describe('importKey', () => {
    it('should import key from ArrayBuffer', async () => {
      const keyData = new ArrayBuffer(32);
      const mockKey = { type: 'secret' };
      mockCrypto.subtle.importKey.mockResolvedValue(mockKey);

      const imported = await importKey(keyData);

      expect(mockCrypto.subtle.importKey).toHaveBeenCalledWith(
        'raw',
        keyData,
        {
          name: 'AES-GCM',
          length: 256
        },
        true,
        ['encrypt', 'decrypt']
      );
      expect(imported).toBe(mockKey);
    });

    it('should throw error when import fails', async () => {
      const keyData = new ArrayBuffer(32);
      mockCrypto.subtle.importKey.mockRejectedValue(new Error('Import failed'));

      await expect(importKey(keyData)).rejects.toThrow('Failed to import encryption key');
    });
  });

  describe('generateKeyId', () => {
    it('should generate a unique key ID', () => {
      const mockArray = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
      mockCrypto.getRandomValues.mockReturnValue(mockArray);

      const keyId = generateKeyId();

      expect(mockCrypto.getRandomValues).toHaveBeenCalledWith(expect.any(Uint8Array));
      expect(keyId).toBe('0102030405060708090a0b0c0d0e0f10');
    });
  });

  describe('encryptImage', () => {
    it('should encrypt image data successfully', async () => {
      const imageBuffer = new ArrayBuffer(1024);
      const mimeType = 'image/jpeg';
      const filename = 'test.jpg';
      
      const mockKey = { type: 'secret' };
      const mockIv = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      const mockEncryptedData = new ArrayBuffer(1040);
      const mockExportedKey = new ArrayBuffer(32);

      mockCrypto.subtle.generateKey.mockResolvedValue(mockKey);
      mockCrypto.getRandomValues.mockReturnValue(mockIv);
      mockCrypto.subtle.encrypt.mockResolvedValue(mockEncryptedData);
      mockCrypto.subtle.exportKey.mockResolvedValue(mockExportedKey);
      mockSessionStorage.setItem.mockImplementation(() => {});

      const result = await encryptImage(imageBuffer, mimeType, filename);

      expect(result.encryptedData).toBe(mockEncryptedData);
      expect(result.iv).toBe(mockIv);
      expect(result.keyId).toBeDefined();
      expect(result.metadata.originalSize).toBe(1024);
      expect(result.metadata.mimeType).toBe(mimeType);
      expect(result.metadata.filename).toBe(filename);
      expect(result.metadata.timestamp).toBeGreaterThan(0);
    });

    it('should use provided key if given', async () => {
      const imageBuffer = new ArrayBuffer(1024);
      const mimeType = 'image/jpeg';
      const filename = 'test.jpg';
      const providedKey = { type: 'secret' };
      
      const mockIv = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      const mockEncryptedData = new ArrayBuffer(1040);
      const mockExportedKey = new ArrayBuffer(32);

      mockCrypto.getRandomValues.mockReturnValue(mockIv);
      mockCrypto.subtle.encrypt.mockResolvedValue(mockEncryptedData);
      mockCrypto.subtle.exportKey.mockResolvedValue(mockExportedKey);
      mockSessionStorage.setItem.mockImplementation(() => {});

      const result = await encryptImage(imageBuffer, mimeType, filename, providedKey as any);

      expect(mockCrypto.subtle.generateKey).not.toHaveBeenCalled();
      expect(result.encryptedData).toBe(mockEncryptedData);
    });

    it('should throw error when encryption fails', async () => {
      const imageBuffer = new ArrayBuffer(1024);
      const mimeType = 'image/jpeg';
      const filename = 'test.jpg';
      
      mockCrypto.subtle.generateKey.mockRejectedValue(new Error('Encryption failed'));

      await expect(encryptImage(imageBuffer, mimeType, filename)).rejects.toThrow('Failed to encrypt image');
    });
  });

  describe('decryptImage', () => {
    it('should decrypt image data successfully', async () => {
      const encryptedImageData = {
        encryptedData: new ArrayBuffer(1040),
        iv: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
        keyId: 'test-key-id',
        metadata: {
          originalSize: 1024,
          mimeType: 'image/jpeg',
          filename: 'test.jpg',
          timestamp: Date.now()
        }
      };

      const mockDecryptedData = new ArrayBuffer(1024);
      const mockKey = { type: 'secret' };
      const mockKeyData = 'base64encodedkey';

      mockSessionStorage.getItem.mockReturnValue(mockKeyData);
      mockCrypto.subtle.importKey.mockResolvedValue(mockKey);
      mockCrypto.subtle.decrypt.mockResolvedValue(mockDecryptedData);

      const result = await decryptImage(encryptedImageData);

      expect(result.data).toBe(mockDecryptedData);
      expect(result.mimeType).toBe('image/jpeg');
      expect(result.filename).toBe('test.jpg');
    });

    it('should throw error when key is not found', async () => {
      const encryptedImageData = {
        encryptedData: new ArrayBuffer(1040),
        iv: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
        keyId: 'missing-key-id',
        metadata: {
          originalSize: 1024,
          mimeType: 'image/jpeg',
          filename: 'test.jpg',
          timestamp: Date.now()
        }
      };

      mockSessionStorage.getItem.mockReturnValue(null);

      await expect(decryptImage(encryptedImageData)).rejects.toThrow('Failed to decrypt image: Encryption key not found');
    });

    it('should throw error when decryption fails', async () => {
      const encryptedImageData = {
        encryptedData: new ArrayBuffer(1040),
        iv: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
        keyId: 'test-key-id',
        metadata: {
          originalSize: 1024,
          mimeType: 'image/jpeg',
          filename: 'test.jpg',
          timestamp: Date.now()
        }
      };

      const mockKey = { type: 'secret' };
      const mockKeyData = 'base64encodedkey';

      mockSessionStorage.getItem.mockReturnValue(mockKeyData);
      mockCrypto.subtle.importKey.mockResolvedValue(mockKey);
      mockCrypto.subtle.decrypt.mockRejectedValue(new Error('Decryption failed'));

      await expect(decryptImage(encryptedImageData)).rejects.toThrow('Failed to decrypt image');
    });
  });

  describe('clearEncryptionKey', () => {
    it('should remove key from session storage', () => {
      const keyId = 'test-key-id';
      
      clearEncryptionKey(keyId);

      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith(`img_key_${keyId}`);
    });

    it('should handle errors gracefully', () => {
      const keyId = 'test-key-id';
      mockSessionStorage.removeItem.mockImplementation(() => {
        throw new Error('Storage error');
      });

      // Should not throw
      expect(() => clearEncryptionKey(keyId)).not.toThrow();
    });
  });

  describe('fileToArrayBuffer', () => {
    it('should convert File to ArrayBuffer', async () => {
      const mockFile = new File(['test content'], 'test.jpg', { type: 'image/jpeg' });
      const mockArrayBuffer = new ArrayBuffer(12);

      // Mock FileReader
      const mockFileReader = {
        readAsArrayBuffer: jest.fn(),
        result: mockArrayBuffer,
        onload: null as any,
        onerror: null as any
      };

      global.FileReader = jest.fn(() => mockFileReader) as any;

      const promise = fileToArrayBuffer(mockFile);
      
      // Simulate successful read
      mockFileReader.onload();

      const result = await promise;
      expect(result).toBe(mockArrayBuffer);
    });

    it('should reject when FileReader fails', async () => {
      const mockFile = new File(['test content'], 'test.jpg', { type: 'image/jpeg' });

      // Mock FileReader
      const mockFileReader = {
        readAsArrayBuffer: jest.fn(),
        result: null,
        onload: null as any,
        onerror: null as any
      };

      global.FileReader = jest.fn(() => mockFileReader) as any;

      const promise = fileToArrayBuffer(mockFile);
      
      // Simulate error
      mockFileReader.onerror();

      await expect(promise).rejects.toThrow('Failed to read file');
    });
  });

  describe('arrayBufferToBlob', () => {
    it('should convert ArrayBuffer to Blob', () => {
      const buffer = new ArrayBuffer(1024);
      const mimeType = 'image/jpeg';

      const blob = arrayBufferToBlob(buffer, mimeType);

      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe(mimeType);
      expect(blob.size).toBe(1024);
    });

    it('should use default mime type when not provided', () => {
      const buffer = new ArrayBuffer(1024);

      const blob = arrayBufferToBlob(buffer);

      expect(blob.type).toBe('application/octet-stream');
    });
  });

  describe('validateEncryptionData', () => {
    it('should return true for valid encryption data', () => {
      const validData = {
        encryptedData: new ArrayBuffer(1040),
        iv: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
        keyId: 'test-key-id',
        metadata: {
          originalSize: 1024,
          mimeType: 'image/jpeg',
          filename: 'test.jpg',
          timestamp: Date.now()
        }
      };

      expect(validateEncryptionData(validData)).toBe(true);
    });

    it('should return false for invalid encryption data', () => {
      const invalidData = {
        encryptedData: null,
        iv: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
        keyId: 'test-key-id',
        metadata: {
          originalSize: 0,
          mimeType: '',
          filename: '',
          timestamp: 0
        }
      };

      expect(validateEncryptionData(invalidData as any)).toBe(false);
    });

    it('should return false when validation throws error', () => {
      const invalidData = null;

      expect(validateEncryptionData(invalidData as any)).toBe(false);
    });
  });
});