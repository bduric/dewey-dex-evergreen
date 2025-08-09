import crypto from 'crypto';
import { dbPool } from '../utils/dbPool';
import { ApiError } from '../utils/ApiError';

/**
 * Database service for session management
 * Handles JWT token blacklisting and session management with PostgreSQL
 */
export class SessionDatabaseService {
  
  /**
   * Create a new user session
   * @param userId User ID
   * @param tokenHash Hashed token
   * @param expiresAt Expiration date
   * @returns Session ID
   */
  async createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<string> {
    try {
      const sessionId = 'session_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
      
      const query = `
        INSERT INTO user_sessions (id, user_id, token_hash, expires_at, created_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
      `;
      
      const result: any = await dbPool.query(query, [
        sessionId,
        userId,
        tokenHash,
        expiresAt,
        new Date()
      ], 'createSession');
      
      return result.rows[0].id;
    } catch (error) {
      console.error('Database error creating session:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to create session', 500);
    }
  }
  
  /**
   * Check if a token is blacklisted (session exists and not expired)
   * @param tokenHash Hashed token
   * @returns True if token is valid (not blacklisted), false if blacklisted
   */
  async isTokenValid(tokenHash: string): Promise<boolean> {
    try {
      const query = `
        SELECT id FROM user_sessions
        WHERE token_hash = $1 AND expires_at > $2
        LIMIT 1
      `;
      
      const result: any = await dbPool.query(query, [tokenHash, new Date()], 'isTokenValid');
      
      // Token is valid if session exists and hasn't expired
      return result.rows.length > 0;
    } catch (error) {
      console.error('Database error checking token validity:', error);
      // On error, assume token is invalid for security
      return false;
    }
  }
  
  /**
   * Blacklist a token (delete the session)
   * @param tokenHash Hashed token
   * @returns True if token was blacklisted successfully
   */
  async blacklistToken(tokenHash: string): Promise<boolean> {
    try {
      const query = `
        DELETE FROM user_sessions
        WHERE token_hash = $1
      `;
      
      const result: any = await dbPool.query(query, [tokenHash], 'blacklistToken');
      
      return result.rowCount > 0;
    } catch (error) {
      console.error('Database error blacklisting token:', error);
      return false;
    }
  }
  
  /**
   * Clean up expired sessions
   * @returns Number of sessions cleaned up
   */
  async cleanupExpiredSessions(): Promise<number> {
    try {
      const query = `
        DELETE FROM user_sessions
        WHERE expires_at < $1
      `;
      
      const result: any = await dbPool.query(query, [new Date()], 'cleanupExpiredSessions');
      
      return result.rowCount || 0;
    } catch (error) {
      console.error('Database error cleaning up expired sessions:', error);
      return 0;
    }
  }
  
  /**
   * Get all active sessions for a user
   * @param userId User ID
   * @returns Array of active sessions
   */
  async getUserSessions(userId: string): Promise<Array<{
    id: string;
    createdAt: Date;
    expiresAt: Date;
  }>> {
    try {
      const query = `
        SELECT id, created_at, expires_at
        FROM user_sessions
        WHERE user_id = $1 AND expires_at > $2
        ORDER BY created_at DESC
      `;
      
      const result: any = await dbPool.query(query, [userId, new Date()], 'getUserSessions');
      
      return result.rows.map((row: any) => ({
        id: row.id,
        createdAt: row.created_at,
        expiresAt: row.expires_at
      }));
    } catch (error) {
      console.error('Database error getting user sessions:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get user sessions', 500);
    }
  }
  
  /**
   * Revoke all sessions for a user (useful for password reset)
   * @param userId User ID
   * @returns Number of sessions revoked
   */
  async revokeAllUserSessions(userId: string): Promise<number> {
    try {
      const query = `
        DELETE FROM user_sessions
        WHERE user_id = $1
      `;
      
      const result: any = await dbPool.query(query, [userId], 'revokeAllUserSessions');
      
      return result.rowCount || 0;
    } catch (error) {
      console.error('Database error revoking user sessions:', error);
      return 0;
    }
  }
  
  /**
   * Get session statistics
   * @returns Session statistics
   */
  async getSessionStats(): Promise<{
    activeSessions: number;
    expiredSessions: number;
    totalSessions: number;
  }> {
    try {
      const query = `
        SELECT 
          COUNT(*) FILTER (WHERE expires_at > $1) as active_sessions,
          COUNT(*) FILTER (WHERE expires_at <= $1) as expired_sessions,
          COUNT(*) as total_sessions
        FROM user_sessions
      `;
      
      const result: any = await dbPool.query(query, [new Date()], 'getSessionStats');
      const row = result.rows[0];
      
      return {
        activeSessions: parseInt(row.active_sessions),
        expiredSessions: parseInt(row.expired_sessions),
        totalSessions: parseInt(row.total_sessions)
      };
    } catch (error) {
      console.error('Database error getting session stats:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get session statistics', 500);
    }
  }
  
  /**
   * Hash a token for storage
   * @param token JWT token
   * @returns Hashed token
   */
  static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}