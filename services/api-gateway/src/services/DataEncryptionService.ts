/**
 * Data Encryption Service
 * Provides encryption/decryption for sensitive PII fields in database
 */

import * as crypto from 'crypto';
import { logger } from '../utils/logger';

export interface EncryptedField {
  encryptedValue: string;
  iv: string;
  keyVersion: number;
}

export interface DecryptedField {
  value: string;
  keyVersion: number;
}

/**
 * Service for encrypting and decrypting sensitive data fields
 */
export class DataEncryptionService {
  private readonly ALGORITHM = 'aes-256-gcm';
  private readonly KEY_LENGTH = 32; // 256 bits
  private readonly IV_LENGTH = 16; // 128 bits
  private readonly TAG_LENGTH = 16; // 128 bits
  private readonly CURRENT_KEY_VERSION = 1;

  private encryptionKeys: Map<number, Buffer> = new Map();

  constructor() {
    this.initializeKeys();
  }

  /**
   * Initialize encryption keys from environment or generate new ones
   */
  private initializeKeys(): void {
    try {
      // In production, these should come from a secure key management service
      const masterKey = process.env.DATA_ENCRYPTION_KEY || this.generateMasterKey();
      
      // Derive key for current version
      const currentKey = this.deriveKey(masterKey, this.CURRENT_KEY_VERSION);
      this.encryptionKeys.set(this.CURRENT_KEY_VERSION, currentKey);

      logger.info('Data encryption service initialized', {
        keyVersion: this.CURRENT_KEY_VERSION,
        algorithm: this.ALGORITHM
      });
    } catch (error) {
      logger.error('Failed to initialize encryption keys', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw new Error('Failed to initialize data encryption service');
    }
  }

  /**
   * Generate a master key (for development only)
   */
  private generateMasterKey(): string {
    const key = crypto.randomBytes(this.KEY_LENGTH);
    const base64Key = key.toString('base64');
    
    logger.warn('Generated new master key - store this securely!', {
      key: base64Key
    });
    
    return base64Key;
  }

  /**
   * Derive encryption key from master key and version
   */
  private deriveKey(masterKey: string, version: number): Buffer {
    const masterBuffer = Buffer.from(masterKey, 'base64');
    const versionBuffer = Buffer.from(version.toString());
    
    return crypto.pbkdf2Sync(
      masterBuffer,
      versionBuffer,
      100000, // iterations
      this.KEY_LENGTH,
      'sha256'
    );
  }

  /**
   * Encrypt a sensitive field value
   */
  encryptField(value: string): EncryptedField {
    try {
      if (!value || value.trim() === '') {
        throw new Error('Cannot encrypt empty value');
      }

      const key = this.encryptionKeys.get(this.CURRENT_KEY_VERSION);
      if (!key) {
        throw new Error(`Encryption key not found for version ${this.CURRENT_KEY_VERSION}`);
      }

      // Generate random IV
      const iv = crypto.randomBytes(this.IV_LENGTH);
      
      // Create cipher
      const cipher = crypto.createCipherGCM(this.ALGORITHM, key, iv);
      cipher.setAAD(Buffer.from('sensitive-data')); // Additional authenticated data
      
      // Encrypt the value
      let encrypted = cipher.update(value, 'utf8', 'base64');
      encrypted += cipher.final('base64');
      
      // Get authentication tag
      const tag = cipher.getAuthTag();
      
      // Combine encrypted data and tag
      const encryptedWithTag = encrypted + ':' + tag.toString('base64');

      return {
        encryptedValue: encryptedWithTag,
        iv: iv.toString('base64'),
        keyVersion: this.CURRENT_KEY_VERSION
      };
    } catch (error) {
      logger.error('Failed to encrypt field', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw new Error('Field encryption failed');
    }
  }

  /**
   * Decrypt a sensitive field value
   */
  decryptField(encryptedField: EncryptedField): DecryptedField {
    try {
      const { encryptedValue, iv, keyVersion } = encryptedField;

      if (!encryptedValue || !iv || !keyVersion) {
        throw new Error('Invalid encrypted field data');
      }

      const key = this.encryptionKeys.get(keyVersion);
      if (!key) {
        // Try to derive key for older version if needed
        if (keyVersion < this.CURRENT_KEY_VERSION) {
          const masterKey = process.env.DATA_ENCRYPTION_KEY;
          if (masterKey) {
            const oldKey = this.deriveKey(masterKey, keyVersion);
            this.encryptionKeys.set(keyVersion, oldKey);
          } else {
            throw new Error(`Encryption key not available for version ${keyVersion}`);
          }
        } else {
          throw new Error(`Encryption key not found for version ${keyVersion}`);
        }
      }

      // Split encrypted data and tag
      const [encrypted, tagBase64] = encryptedValue.split(':');
      if (!encrypted || !tagBase64) {
        throw new Error('Invalid encrypted data format');
      }

      const tag = Buffer.from(tagBase64, 'base64');
      const ivBuffer = Buffer.from(iv, 'base64');

      // Create decipher
      const decipher = crypto.createDecipherGCM(this.ALGORITHM, key, ivBuffer);
      decipher.setAAD(Buffer.from('sensitive-data'));
      decipher.setAuthTag(tag);

      // Decrypt the value
      let decrypted = decipher.update(encrypted, 'base64', 'utf8');
      decrypted += decipher.final('utf8');

      return {
        value: decrypted,
        keyVersion
      };
    } catch (error) {
      logger.error('Failed to decrypt field', {
        keyVersion: encryptedField.keyVersion,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw new Error('Field decryption failed');
    }
  }

  /**
   * Encrypt multiple fields at once
   */
  encryptFields(fields: Record<string, string>): Record<string, EncryptedField> {
    const encrypted: Record<string, EncryptedField> = {};
    
    for (const [key, value] of Object.entries(fields)) {
      if (value && value.trim() !== '') {
        encrypted[key] = this.encryptField(value);
      }
    }
    
    return encrypted;
  }

  /**
   * Decrypt multiple fields at once
   */
  decryptFields(encryptedFields: Record<string, EncryptedField>): Record<string, string> {
    const decrypted: Record<string, string> = {};
    
    for (const [key, encryptedField] of Object.entries(encryptedFields)) {
      try {
        const decryptedField = this.decryptField(encryptedField);
        decrypted[key] = decryptedField.value;
      } catch (error) {
        logger.warn('Failed to decrypt field, skipping', {
          field: key,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        // Skip fields that can't be decrypted
      }
    }
    
    return decrypted;
  }

  /**
   * Check if a value is encrypted
   */
  isEncrypted(value: any): value is EncryptedField {
    return (
      typeof value === 'object' &&
      value !== null &&
      typeof value.encryptedValue === 'string' &&
      typeof value.iv === 'string' &&
      typeof value.keyVersion === 'number'
    );
  }

  /**
   * Rotate encryption keys (for key rotation)
   */
  rotateKeys(): void {
    try {
      const newVersion = this.CURRENT_KEY_VERSION + 1;
      const masterKey = process.env.DATA_ENCRYPTION_KEY;
      
      if (!masterKey) {
        throw new Error('Master key not available for rotation');
      }

      const newKey = this.deriveKey(masterKey, newVersion);
      this.encryptionKeys.set(newVersion, newKey);

      logger.info('Encryption keys rotated', {
        oldVersion: this.CURRENT_KEY_VERSION,
        newVersion
      });

      // Note: In production, you would update CURRENT_KEY_VERSION
      // and re-encrypt existing data with the new key
    } catch (error) {
      logger.error('Failed to rotate encryption keys', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw new Error('Key rotation failed');
    }
  }

  /**
   * Get encryption statistics
   */
  getEncryptionStats(): {
    algorithm: string;
    keyVersion: number;
    availableKeyVersions: number[];
  } {
    return {
      algorithm: this.ALGORITHM,
      keyVersion: this.CURRENT_KEY_VERSION,
      availableKeyVersions: Array.from(this.encryptionKeys.keys())
    };
  }

  /**
   * Securely wipe encryption keys from memory
   */
  wipeKeys(): void {
    try {
      for (const [version, key] of this.encryptionKeys.entries()) {
        // Overwrite key buffer with random data
        crypto.randomFillSync(key);
        key.fill(0);
      }
      
      this.encryptionKeys.clear();
      
      logger.info('Encryption keys wiped from memory');
    } catch (error) {
      logger.error('Failed to wipe encryption keys', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

// Export singleton instance
export const dataEncryptionService = new DataEncryptionService();