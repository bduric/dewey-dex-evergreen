import crypto from 'crypto';
import { dbPool } from '../utils/dbPool';
import { ApiError } from '../utils/ApiError';

/**
 * Database service for password reset operations
 * Handles password reset tokens with PostgreSQL storage
 */
export class PasswordResetDatabaseService {
  private readonly resetTokenExpiration: number = 3600000; // 1 hour in milliseconds
  
  /**
   * Create a password reset token
   * @param email User email
   * @returns Reset token
   */
  async createResetToken(email: string): Promise<string> {
    try {
      // Generate a secure random token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + this.resetTokenExpiration);
      
      // First, clean up any existing tokens for this email
      await this.cleanupUserResetTokens(email);
      
      // Create new reset token record
      // We'll store this in a separate table for password resets
      const query = `
        INSERT INTO password_reset_tokens (email, token, expires_at, created_at)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO UPDATE SET
          token = EXCLUDED.token,
          expires_at = EXCLUDED.expires_at,
          created_at = EXCLUDED.created_at
      `;
      
      await dbPool.query(query, [email, resetToken, expiresAt, new Date()], 'createResetToken');
      
      return resetToken;
    } catch (error) {
      console.error('Database error creating reset token:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to create reset token', 500);
    }
  }
  
  /**
   * Validate a password reset token
   * @param token Reset token
   * @returns Email if token is valid, null otherwise
   */
  async validateResetToken(token: string): Promise<string | null> {
    try {
      const query = `
        SELECT email FROM password_reset_tokens
        WHERE token = $1 AND expires_at > $2
      `;
      
      const result: any = await dbPool.query(query, [token, new Date()], 'validateResetToken');
      
      if (result.rows.length === 0) {
        return null;
      }
      
      return result.rows[0].email;
    } catch (error) {
      console.error('Database error validating reset token:', error);
      return null;
    }
  }
  
  /**
   * Use a password reset token (delete it after use)
   * @param token Reset token
   * @returns Email if token was valid and used, null otherwise
   */
  async useResetToken(token: string): Promise<string | null> {
    try {
      // First validate the token
      const email = await this.validateResetToken(token);
      
      if (!email) {
        return null;
      }
      
      // Delete the token so it can't be used again
      const deleteQuery = `
        DELETE FROM password_reset_tokens
        WHERE token = $1
      `;
      
      await dbPool.query(deleteQuery, [token], 'useResetToken');
      
      return email;
    } catch (error) {
      console.error('Database error using reset token:', error);
      return null;
    }
  }
  
  /**
   * Clean up expired reset tokens
   * @returns Number of tokens cleaned up
   */
  async cleanupExpiredTokens(): Promise<number> {
    try {
      const query = `
        DELETE FROM password_reset_tokens
        WHERE expires_at < $1
      `;
      
      const result: any = await dbPool.query(query, [new Date()], 'cleanupExpiredTokens');
      
      return result.rowCount || 0;
    } catch (error) {
      console.error('Database error cleaning up expired tokens:', error);
      return 0;
    }
  }
  
  /**
   * Clean up all reset tokens for a specific user
   * @param email User email
   * @returns Number of tokens cleaned up
   */
  async cleanupUserResetTokens(email: string): Promise<number> {
    try {
      const query = `
        DELETE FROM password_reset_tokens
        WHERE email = $1
      `;
      
      const result: any = await dbPool.query(query, [email], 'cleanupUserResetTokens');
      
      return result.rowCount || 0;
    } catch (error) {
      console.error('Database error cleaning up user reset tokens:', error);
      return 0;
    }
  }
  
  /**
   * Get reset token statistics
   * @returns Reset token statistics
   */
  async getResetTokenStats(): Promise<{
    activeTokens: number;
    expiredTokens: number;
    totalTokens: number;
  }> {
    try {
      const query = `
        SELECT 
          COUNT(*) FILTER (WHERE expires_at > $1) as active_tokens,
          COUNT(*) FILTER (WHERE expires_at <= $1) as expired_tokens,
          COUNT(*) as total_tokens
        FROM password_reset_tokens
      `;
      
      const result: any = await dbPool.query(query, [new Date()], 'getResetTokenStats');
      const row = result.rows[0];
      
      return {
        activeTokens: parseInt(row.active_tokens),
        expiredTokens: parseInt(row.expired_tokens),
        totalTokens: parseInt(row.total_tokens)
      };
    } catch (error) {
      console.error('Database error getting reset token stats:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get reset token statistics', 500);
    }
  }
}