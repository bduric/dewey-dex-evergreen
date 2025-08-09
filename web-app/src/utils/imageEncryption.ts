/**
 * Client-side image encryption utilities
 * Provides AES-GCM encryption for images before upload
 */

export interface EncryptedImageData {
  encryptedData: ArrayBuffer;
  iv: Uint8Array;
  keyId: string;
  metadata: {
    originalSize: number;
    mimeType: string;
    filename: string;
    timestamp: number;
  };
}

export interface DecryptedImageData {
  data: ArrayBuffer;
  mimeType: string;
  filename: string;
}

/**
 * Generate a cryptographic key for image encryption
 */
export async function generateEncryptionKey(): Promise<CryptoKey> {
  try {
    const key = await window.crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256
      },
      true, // extractable
      ['encrypt', 'decrypt']
    );
    
    return key;
  } catch (error) {
    throw new Error(`Failed to generate encryption key: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Export encryption key to store securely
 */
export async function exportKey(key: CryptoKey): Promise<ArrayBuffer> {
  try {
    return await window.crypto.subtle.exportKey('raw', key);
  } catch (error) {
    throw new Error(`Failed to export encryption key: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Import encryption key from stored data
 */
export async function importKey(keyData: ArrayBuffer): Promise<CryptoKey> {
  try {
    return await window.crypto.subtle.importKey(
      'raw',
      keyData,
      {
        name: 'AES-GCM',
        length: 256
      },
      true,
      ['encrypt', 'decrypt']
    );
  } catch (error) {
    throw new Error(`Failed to import encryption key: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Generate a unique key identifier
 */
export function generateKeyId(): string {
  const array = new Uint8Array(16);
  window.crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Encrypt image data before upload
 */
export async function encryptImage(
  imageBuffer: ArrayBuffer,
  mimeType: string,
  filename: string,
  key?: CryptoKey
): Promise<EncryptedImageData> {
  try {
    // Generate key if not provided
    const encryptionKey = key || await generateEncryptionKey();
    
    // Generate random IV
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    
    // Encrypt the image data
    const encryptedData = await window.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      encryptionKey,
      imageBuffer
    );
    
    // Generate key ID for tracking
    const keyId = generateKeyId();
    
    // Store key in session storage temporarily (in production, use secure key management)
    const exportedKey = await exportKey(encryptionKey);
    sessionStorage.setItem(`img_key_${keyId}`, btoa(String.fromCharCode(...new Uint8Array(exportedKey))));
    
    return {
      encryptedData,
      iv,
      keyId,
      metadata: {
        originalSize: imageBuffer.byteLength,
        mimeType,
        filename,
        timestamp: Date.now()
      }
    };
  } catch (error) {
    throw new Error(`Failed to encrypt image: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Decrypt image data after download
 */
export async function decryptImage(encryptedImageData: EncryptedImageData): Promise<DecryptedImageData> {
  try {
    // Retrieve key from session storage
    const keyData = sessionStorage.getItem(`img_key_${encryptedImageData.keyId}`);
    if (!keyData) {
      throw new Error('Encryption key not found');
    }
    
    // Convert base64 key back to ArrayBuffer
    const keyBuffer = new Uint8Array(atob(keyData).split('').map(char => char.charCodeAt(0)));
    const key = await importKey(keyBuffer.buffer);
    
    // Decrypt the data
    const decryptedData = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: encryptedImageData.iv
      },
      key,
      encryptedImageData.encryptedData
    );
    
    return {
      data: decryptedData,
      mimeType: encryptedImageData.metadata.mimeType,
      filename: encryptedImageData.metadata.filename
    };
  } catch (error) {
    throw new Error(`Failed to decrypt image: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Securely clear encryption key from memory
 */
export function clearEncryptionKey(keyId: string): void {
  try {
    sessionStorage.removeItem(`img_key_${keyId}`);
  } catch (error) {
    console.warn('Failed to clear encryption key:', error);
  }
}

/**
 * Convert File to ArrayBuffer for encryption
 */
export function fileToArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert file to ArrayBuffer'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Convert ArrayBuffer to Blob for upload
 */
export function arrayBufferToBlob(buffer: ArrayBuffer, mimeType: string = 'application/octet-stream'): Blob {
  return new Blob([buffer], { type: mimeType });
}

/**
 * Check if Web Crypto API is available
 */
export function isEncryptionSupported(): boolean {
  return !!(window.crypto && window.crypto.subtle);
}

/**
 * Validate encryption parameters
 */
export function validateEncryptionData(data: EncryptedImageData): boolean {
  try {
    return !!(
      data.encryptedData &&
      data.iv &&
      data.keyId &&
      data.metadata &&
      data.metadata.originalSize > 0 &&
      data.metadata.mimeType &&
      data.metadata.filename &&
      data.metadata.timestamp > 0
    );
  } catch {
    return false;
  }
}