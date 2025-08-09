import { Pool } from 'pg';
import { config } from '../config';
import { User } from '../models/User';
import { AuthRequest } from '../../../shared/src/types/user';
import { ApiError } from '../utils/ApiError';
import { dbPool } from '../utils/dbPool';
import { dataEncryptionService, EncryptedField } from './DataEncryptionService';
import { logger } from '../utils/logger';

/**
 * Database service for user operations
 * Handles all user-related database operations with PostgreSQL
 */
export class UserDatabaseService {

  /**
   * Map database row to User object with ID verification fields
   * @param row Database row
   * @returns User object with ID
   */
  private mapRowToUser(row: any): User & { id: string } {
    // Decrypt sensitive fields if they are encrypted (handle missing columns gracefully)
    const decryptedFields = this.decryptSensitiveFields({
      idFirstName: row.id_first_name || null,
      idLastName: row.id_last_name || null,
      idFullName: row.id_full_name || null,
      idAddress: row.id_address || null,
      idCity: row.id_city || null,
      idState: row.id_state || null,
      idZipCode: row.id_zip_code || null
    });

    // Parse interests - handle both PostgreSQL array and JSON string formats
    let interests = [];
    if (row.interests) {
      if (Array.isArray(row.interests)) {
        // PostgreSQL array format
        interests = row.interests;
      } else if (typeof row.interests === 'string') {
        try {
          // JSON string format (fallback)
          interests = JSON.parse(row.interests);
        } catch {
          // If it's a malformed JSON, treat as empty array
          interests = [];
        }
      }
    }

    return {
      id: row.id,
      libraryCardId: row.library_card_id,
      email: row.email,
      name: row.name,
      hashedPassword: row.hashed_password,
      interests: interests,
      isMinor: row.is_minor || false,
      parentUserId: row.parent_user_id || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      // ID verification fields (decrypted) - handle missing columns
      idDocumentType: row.id_document_type || null,
      idImageUrl: row.id_image_url || null,
      idFirstName: decryptedFields.idFirstName || null,
      idLastName: decryptedFields.idLastName || null,
      idFullName: decryptedFields.idFullName || null,
      idAddress: decryptedFields.idAddress || null,
      idCity: decryptedFields.idCity || null,
      idState: decryptedFields.idState || null,
      idZipCode: decryptedFields.idZipCode || null,
      idDateOfBirth: row.id_date_of_birth || null,
      idProcessedAt: row.id_processed_at || null,
      ocrConfidence: row.ocr_confidence ? parseFloat(row.ocr_confidence) : undefined
    };
  }

  /**
   * Encrypt sensitive PII fields before storing
   */
  private encryptSensitiveFields(fields: Record<string, string | undefined>): Record<string, any> {
    const encrypted: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(fields)) {
      if (value && value.trim() !== '') {
        try {
          encrypted[key] = JSON.stringify(dataEncryptionService.encryptField(value));
        } catch (error) {
          logger.warn('Failed to encrypt field, storing as plain text', {
            field: key,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          encrypted[key] = value; // Fallback to plain text
        }
      } else {
        encrypted[key] = value;
      }
    }
    
    return encrypted;
  }

  /**
   * Decrypt sensitive PII fields after retrieving
   */
  private decryptSensitiveFields(fields: Record<string, any>): Record<string, string | undefined> {
    const decrypted: Record<string, string | undefined> = {};
    
    for (const [key, value] of Object.entries(fields)) {
      if (value && typeof value === 'string') {
        try {
          // Try to parse as encrypted field
          const encryptedField: EncryptedField = JSON.parse(value);
          if (dataEncryptionService.isEncrypted(encryptedField)) {
            const decryptedField = dataEncryptionService.decryptField(encryptedField);
            decrypted[key] = decryptedField.value;
          } else {
            // Not encrypted, use as-is
            decrypted[key] = value;
          }
        } catch (error) {
          // If parsing fails, assume it's plain text
          decrypted[key] = value;
        }
      } else {
        decrypted[key] = value;
      }
    }
    
    return decrypted;
  }
  
  /**
   * Create a new user in the database
   * @param userData User registration data
   * @param hashedPassword Hashed password
   * @returns Created user with ID
   */
  async createUser(userData: AuthRequest, hashedPassword: string): Promise<User & { id: string }> {
    try {
      // Generate a unique ID
      const userId = 'user_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
      
      // First, try to create user with basic fields only
      const basicQuery = `
        INSERT INTO users (
          id, library_card_id, email, name, hashed_password, interests, is_minor, 
          created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `;
      
      const now = new Date();
      const basicValues = [
        userId,
        userData.libraryCardId,
        userData.email,
        userData.name,
        hashedPassword,
        [], // Empty interests array initially (PostgreSQL array format)
        false, // Default to not minor
        now,
        now
      ];
      
      logger.info('Creating user with basic fields', { 
        userId, 
        email: userData.email, 
        libraryCardId: userData.libraryCardId 
      });
      
      const result: any = await dbPool.query(basicQuery, basicValues, 'createUser');
      const row = result.rows[0];
      
      // If ID data is provided, try to update the user with ID verification fields
      if (userData.idData) {
        try {
          await this.updateUserIdData(userId, userData.idData);
          logger.info('Updated user with ID verification data', { userId });
        } catch (idError) {
          logger.warn('Failed to update user with ID data, but user was created successfully', {
            userId,
            error: idError instanceof Error ? idError.message : 'Unknown error'
          });
        }
      }
      
      return this.mapRowToUser(row);
    } catch (error: any) {
      // Handle unique constraint violations
      if (error.code === '23505') {
        if (error.constraint === 'users_email_key') {
          throw new ApiError('USER_EXISTS', 'A user with this email already exists', 409);
        }
        if (error.constraint === 'users_library_card_id_key') {
          throw new ApiError('LIBRARY_CARD_EXISTS', 'This library card is already registered', 409);
        }
      }
      
      logger.error('Database error creating user:', {
        error: error.message,
        code: error.code,
        constraint: error.constraint,
        detail: error.detail
      });
      throw new ApiError('DATABASE_ERROR', 'Failed to create user', 500);
    }
  }

  /**
   * Update user with ID verification data
   * @param userId User ID
   * @param idData ID verification data
   */
  private async updateUserIdData(userId: string, idData: any): Promise<void> {
    try {
      // Encrypt sensitive fields
      const encryptedFields = this.encryptSensitiveFields({
        idFirstName: idData.idFirstName,
        idLastName: idData.idLastName,
        idFullName: idData.idFullName,
        idAddress: idData.idAddress,
        idCity: idData.idCity,
        idState: idData.idState,
        idZipCode: idData.idZipCode
      });

      const updateQuery = `
        UPDATE users SET
          id_document_type = $2,
          id_image_url = $3,
          id_first_name = $4,
          id_last_name = $5,
          id_full_name = $6,
          id_address = $7,
          id_city = $8,
          id_state = $9,
          id_zip_code = $10,
          id_date_of_birth = $11,
          id_processed_at = $12,
          ocr_confidence = $13,
          updated_at = $14
        WHERE id = $1
      `;

      const values = [
        userId,
        idData.documentType || null,
        idData.imageUrl || null,
        encryptedFields.idFirstName || null,
        encryptedFields.idLastName || null,
        encryptedFields.idFullName || null,
        encryptedFields.idAddress || null,
        encryptedFields.idCity || null,
        encryptedFields.idState || null,
        encryptedFields.idZipCode || null,
        idData.idDateOfBirth ? new Date(idData.idDateOfBirth) : null,
        new Date(),
        idData.ocrConfidence || null,
        new Date()
      ];

      await dbPool.query(updateQuery, values, 'updateUserIdData');
    } catch (error) {
      // If ID columns don't exist, that's okay - just log it
      logger.info('ID verification columns may not exist in users table, skipping ID data update');
      throw error;
    }
  }
  
  /**
   * Find user by email
   * @param email User email
   * @returns User if found, null otherwise
   */
  async findUserByEmail(email: string): Promise<(User & { id: string }) | null> {
    try {
      const query = `
        SELECT * FROM users
        WHERE email = $1
      `;
      
      const result: any = await dbPool.query(query, [email], 'findUserByEmail');
      
      if (result.rows.length === 0) {
        return null;
      }
      
      const row = result.rows[0];
      return this.mapRowToUser(row);
    } catch (error) {
      console.error('Database error finding user by email:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to find user', 500);
    }
  }
  
  /**
   * Find user by ID
   * @param userId User ID
   * @returns User if found, null otherwise
   */
  async findUserById(userId: string): Promise<(User & { id: string }) | null> {
    try {
      const query = `
        SELECT * FROM users
        WHERE id = $1
      `;
      
      const result: any = await dbPool.query(query, [userId], 'findUserById');
      
      if (result.rows.length === 0) {
        return null;
      }
      
      const row = result.rows[0];
      return this.mapRowToUser(row);
    } catch (error) {
      console.error('Database error finding user by ID:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to find user', 500);
    }
  }
  
  /**
   * Update user password
   * @param userId User ID
   * @param hashedPassword New hashed password
   * @returns True if updated successfully
   */
  async updateUserPassword(userId: string, hashedPassword: string): Promise<boolean> {
    try {
      const query = `
        UPDATE users 
        SET hashed_password = $1, updated_at = $2
        WHERE id = $3
      `;
      
      const result: any = await dbPool.query(query, [hashedPassword, new Date(), userId], 'updateUserPassword');
      
      return result.rowCount > 0;
    } catch (error) {
      console.error('Database error updating user password:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to update password', 500);
    }
  }
  
  /**
   * Update user profile
   * @param userId User ID
   * @param profileData Profile data to update
   * @returns Updated user profile
   */
  async updateUserProfile(userId: string, profileData: Partial<User>): Promise<(User & { id: string }) | null> {
    try {
      // Build dynamic query based on provided fields
      const updateFields: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;
      
      if (profileData.name !== undefined) {
        updateFields.push(`name = $${paramIndex++}`);
        values.push(profileData.name);
      }
      
      if (profileData.email !== undefined) {
        updateFields.push(`email = $${paramIndex++}`);
        values.push(profileData.email);
      }
      
      if (profileData.interests !== undefined) {
        updateFields.push(`interests = $${paramIndex++}`);
        values.push(profileData.interests);
      }
      
      // Always update the updated_at timestamp
      updateFields.push(`updated_at = $${paramIndex++}`);
      values.push(new Date());
      
      // Add userId as the last parameter
      values.push(userId);
      
      const query = `
        UPDATE users 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING *
      `;
      
      const result: any = await dbPool.query(query, values, 'updateUserProfile');
      
      if (result.rows.length === 0) {
        return null;
      }
      
      const row = result.rows[0];
      return this.mapRowToUser(row);
    } catch (error: any) {
      // Handle unique constraint violations
      if (error.code === '23505') {
        if (error.constraint === 'users_email_key') {
          throw new ApiError('EMAIL_EXISTS', 'A user with this email already exists', 409);
        }
      }
      
      console.error('Database error updating user profile:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to update user profile', 500);
    }
  }
  
  /**
   * Update user interests
   * @param userId User ID
   * @param interests Array of interests
   * @returns True if updated successfully
   */
  async updateUserInterests(userId: string, interests: string[]): Promise<boolean> {
    try {
      const query = `
        UPDATE users 
        SET interests = $1, updated_at = $2
        WHERE id = $3
      `;
      
      const result: any = await dbPool.query(query, [interests, new Date(), userId], 'updateUserInterests');
      
      return result.rowCount > 0;
    } catch (error) {
      console.error('Database error updating user interests:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to update interests', 500);
    }
  }
  
  /**
   * Check if library card exists
   * @param libraryCardId Library card ID
   * @returns True if exists, false otherwise
   */
  async libraryCardExists(libraryCardId: string): Promise<boolean> {
    try {
      const query = `
        SELECT 1 FROM users
        WHERE library_card_id = $1
        LIMIT 1
      `;
      
      const result: any = await dbPool.query(query, [libraryCardId], 'libraryCardExists');
      
      return result.rows.length > 0;
    } catch (error) {
      console.error('Database error checking library card:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to check library card', 500);
    }
  }
  
  /**
   * Store ID image data for a user
   * @param userId User ID
   * @param imageData Image buffer
   * @param mimeType MIME type of the image
   * @param filename Original filename
   * @returns True if stored successfully
   */
  async storeUserIdImage(
    userId: string, 
    imageData: Buffer, 
    mimeType: string, 
    filename: string
  ): Promise<boolean> {
    try {
      const query = `
        UPDATE users 
        SET 
          id_image_data = $1,
          id_image_mime_type = $2,
          id_image_size = $3,
          id_image_filename = $4,
          updated_at = $5
        WHERE id = $6
      `;
      
      const values = [
        imageData,
        mimeType,
        imageData.length,
        filename,
        new Date(),
        userId
      ];
      
      const result: any = await dbPool.query(query, values, 'storeUserIdImage');
      
      return result.rowCount > 0;
    } catch (error) {
      console.error('Database error storing user ID image:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to store ID image', 500);
    }
  }

  /**
   * Retrieve ID image data for a user
   * @param userId User ID
   * @returns Image data and metadata if found, null otherwise
   */
  async getUserIdImage(userId: string): Promise<{
    imageData: Buffer;
    mimeType: string;
    filename: string;
    size: number;
  } | null> {
    try {
      const query = `
        SELECT 
          id_image_data,
          id_image_mime_type,
          id_image_filename,
          id_image_size
        FROM users
        WHERE id = $1 AND id_image_data IS NOT NULL
      `;
      
      const result: any = await dbPool.query(query, [userId], 'getUserIdImage');
      
      if (result.rows.length === 0) {
        return null;
      }
      
      const row = result.rows[0];
      
      return {
        imageData: row.id_image_data,
        mimeType: row.id_image_mime_type,
        filename: row.id_image_filename,
        size: row.id_image_size
      };
    } catch (error) {
      console.error('Database error retrieving user ID image:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to retrieve ID image', 500);
    }
  }

  /**
   * Update user ID verification data
   * @param userId User ID
   * @param idData ID verification data
   * @returns True if updated successfully
   */
  async updateUserIdVerification(userId: string, idData: {
    documentType?: string;
    firstName?: string;
    lastName?: string;
    fullName?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    dateOfBirth?: Date;
    ocrConfidence?: number;
  }): Promise<boolean> {
    try {
      // Build dynamic query based on provided fields
      const updateFields: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;
      
      if (idData.documentType !== undefined) {
        updateFields.push(`id_document_type = $${paramIndex++}`);
        values.push(idData.documentType);
      }
      
      if (idData.firstName !== undefined) {
        updateFields.push(`id_first_name = $${paramIndex++}`);
        
        // Encrypt sensitive fields before updating
        const encryptedFields = this.encryptSensitiveFields({
          firstName: idData.firstName,
          lastName: idData.lastName,
          fullName: idData.fullName,
          address: idData.address,
          city: idData.city,
          state: idData.state,
          zipCode: idData.zipCode
        });
        
        values.push(encryptedFields.firstName);
      }
      
      if (idData.lastName !== undefined) {
        updateFields.push(`id_last_name = $${paramIndex++}`);
        values.push(encryptedFields.lastName);
      }
      
      if (idData.fullName !== undefined) {
        updateFields.push(`id_full_name = $${paramIndex++}`);
        values.push(encryptedFields.fullName);
      }
      
      if (idData.address !== undefined) {
        updateFields.push(`id_address = $${paramIndex++}`);
        values.push(encryptedFields.address);
      }
      
      if (idData.city !== undefined) {
        updateFields.push(`id_city = $${paramIndex++}`);
        values.push(encryptedFields.city);
      }
      
      if (idData.state !== undefined) {
        updateFields.push(`id_state = $${paramIndex++}`);
        values.push(encryptedFields.state);
      }
      
      if (idData.zipCode !== undefined) {
        updateFields.push(`id_zip_code = $${paramIndex++}`);
        values.push(encryptedFields.zipCode);
      }
      
      if (idData.dateOfBirth !== undefined) {
        updateFields.push(`id_date_of_birth = $${paramIndex++}`);
        values.push(idData.dateOfBirth);
      }
      
      if (idData.ocrConfidence !== undefined) {
        updateFields.push(`ocr_confidence = $${paramIndex++}`);
        values.push(idData.ocrConfidence);
      }
      
      // Always update the processed timestamp and updated_at
      updateFields.push(`id_processed_at = $${paramIndex++}`);
      values.push(new Date());
      
      updateFields.push(`updated_at = $${paramIndex++}`);
      values.push(new Date());
      
      // Add userId as the last parameter
      values.push(userId);
      
      const query = `
        UPDATE users 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
      `;
      
      const result: any = await dbPool.query(query, values, 'updateUserIdVerification');
      
      return result.rowCount > 0;
    } catch (error) {
      console.error('Database error updating user ID verification:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to update ID verification data', 500);
    }
  }

  /**
   * Check if user has ID verification data
   * @param userId User ID
   * @returns True if user has ID verification data
   */
  async userHasIdVerification(userId: string): Promise<boolean> {
    try {
      const query = `
        SELECT 1 FROM users
        WHERE id = $1 AND id_processed_at IS NOT NULL
        LIMIT 1
      `;
      
      const result: any = await dbPool.query(query, [userId], 'userHasIdVerification');
      
      return result.rows.length > 0;
    } catch (error) {
      console.error('Database error checking user ID verification:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to check ID verification status', 500);
    }
  }

  /**
   * Get user statistics
   * @returns User statistics
   */
  async getUserStats(): Promise<{
    totalUsers: number;
    minorUsers: number;
    usersWithInterests: number;
    usersWithIdVerification: number;
  }> {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_users,
          COUNT(*) FILTER (WHERE is_minor = true) as minor_users,
          COUNT(*) FILTER (WHERE array_length(interests, 1) > 0) as users_with_interests,
          COUNT(*) FILTER (WHERE id_processed_at IS NOT NULL) as users_with_id_verification
        FROM users
      `;
      
      const result: any = await dbPool.query(query, [], 'getUserStats');
      const row = result.rows[0];
      
      return {
        totalUsers: parseInt(row.total_users),
        minorUsers: parseInt(row.minor_users),
        usersWithInterests: parseInt(row.users_with_interests),
        usersWithIdVerification: parseInt(row.users_with_id_verification)
      };
    } catch (error) {
      console.error('Database error getting user stats:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get user statistics', 500);
    }
  }
}