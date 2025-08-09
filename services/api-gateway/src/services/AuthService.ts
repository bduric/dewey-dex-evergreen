import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config';
import { IAuthService } from './interfaces/IAuthService';
import { User } from '../models/User';
import { AuthRequest } from '@shared/types/user';
import { ServiceContainer } from './ServiceContainer';
import { ApiError } from '../utils/ApiError';
import { UserDatabaseService } from './UserDatabaseService';
import { SessionDatabaseService } from './SessionDatabaseService';
import { PasswordResetDatabaseService } from './PasswordResetDatabaseService';

/**
 * Authentication Service Implementation
 * Handles user authentication, registration, and token management
 */
export class AuthService implements IAuthService {
  private readonly saltRounds: number;
  private readonly jwtSecret: string;
  private readonly tokenExpiration: string;
  private readonly userDb: UserDatabaseService;
  private readonly sessionDb: SessionDatabaseService;
  private readonly passwordResetDb: PasswordResetDatabaseService;
  
  constructor() {
    this.saltRounds = config.auth.saltRounds || 10;
    this.jwtSecret = config.auth.jwtSecret;
    this.tokenExpiration = config.auth.tokenExpiration || '24h';
    this.userDb = new UserDatabaseService();
    this.sessionDb = new SessionDatabaseService();
    this.passwordResetDb = new PasswordResetDatabaseService();
  }
  
  async initialize(): Promise<void> {
    console.log('Auth service initialized with PostgreSQL');
    
    // Add a test user for development
    if (config.server.env === 'development') {
      try {
        // Check if test user already exists
        const existingUser = await this.userDb.findUserByEmail('test@example.com');
        
        if (!existingUser) {
          const testUserData = {
            libraryCardId: 'ABC-123456',
            email: 'test@example.com',
            name: 'Test User',
            password: 'Password1!'
          };
          
          await this.register(testUserData);
          console.log('Test user created for development');
        } else {
          console.log('Test user already exists');
        }
      } catch (error) {
        console.error('Error creating test user:', error);
      }
    }
    
    // Set up periodic cleanup of expired tokens and sessions
    if (config.server.env !== 'test') {
      setInterval(async () => {
        try {
          const expiredSessions = await this.sessionDb.cleanupExpiredSessions();
          const expiredResetTokens = await this.passwordResetDb.cleanupExpiredTokens();
          
          if (expiredSessions > 0 || expiredResetTokens > 0) {
            console.log(`Cleaned up ${expiredSessions} expired sessions and ${expiredResetTokens} expired reset tokens`);
          }
        } catch (error) {
          console.error('Error during periodic cleanup:', error);
        }
      }, 3600000); // Run every hour
    }
  }
  
  async shutdown(): Promise<void> {
    console.log('Auth service shutting down');
  }
  
  /**
   * Register a new user
   * @param userData User registration data
   */
  async register(userData: AuthRequest): Promise<{ user: User; token: string }> {
    try {
      // Validate library card with ILS
      const ilsService = ServiceContainer.getInstance().getIlsService();
      const isValidCard = await ilsService.validateLibraryCard(userData.libraryCardId || '');
      
      if (!isValidCard) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Library card ID is not valid or not found', 400);
      }
      
      // Hash the password
      const hashedPassword = await this.hashPassword(userData.password);
      
      // Create user in database
      const userWithId = await this.userDb.createUser(userData, hashedPassword);
      
      // Generate JWT token
      const token = this.generateToken(userWithId);
      
      // Create session in database
      const tokenHash = SessionDatabaseService.hashToken(token);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
      await this.sessionDb.createSession(userWithId.id, tokenHash, expiresAt);
      
      return { user: userWithId, token };
    } catch (error) {
      // Enhanced error handling
      if (error instanceof ApiError) {
        // Re-throw ApiErrors as-is (they already have proper error codes and messages)
        throw error;
      } else if (error instanceof Error) {
        console.error('Registration error:', error);
        throw new ApiError('REGISTRATION_FAILED', 'Failed to register user', 500, {
          originalError: error.message
        });
      } else {
        throw new ApiError('UNKNOWN_ERROR', 'An unknown error occurred during registration', 500);
      }
    }
  }
  
  /**
   * Authenticate a user
   * @param email User email
   * @param password User password
   */
  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    try {
      // Find user by email in database
      const user = await this.userDb.findUserByEmail(email);
      
      if (!user) {
        throw new ApiError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
      }
      
      // Verify password
      const isPasswordValid = await this.verifyPassword(password, user.hashedPassword);
      
      if (!isPasswordValid) {
        throw new ApiError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
      }
      
      // Generate JWT token
      const token = this.generateToken(user);
      
      // Create session in database
      const tokenHash = SessionDatabaseService.hashToken(token);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
      await this.sessionDb.createSession(user.id, tokenHash, expiresAt);
      
      return { user, token };
    } catch (error) {
      // Enhanced error handling
      if (error instanceof ApiError) {
        throw error;
      } else if (error instanceof Error) {
        console.error('Login error:', error);
        throw new ApiError('LOGIN_FAILED', 'Failed to authenticate user', 500, {
          originalError: error.message
        });
      } else {
        throw new ApiError('UNKNOWN_ERROR', 'An unknown error occurred during login', 500);
      }
    }
  }
  
  /**
   * Logout a user by blacklisting their token
   * @param token JWT token to blacklist
   */
  async logout(token: string): Promise<boolean> {
    try {
      const tokenHash = SessionDatabaseService.hashToken(token);
      return await this.sessionDb.blacklistToken(tokenHash);
    } catch (error) {
      console.error('Logout error:', error);
      return false;
    }
  }
  
  /**
   * Check if a token is blacklisted
   * @param token JWT token to check
   */
  async isTokenBlacklisted(token: string): Promise<boolean> {
    try {
      const tokenHash = SessionDatabaseService.hashToken(token);
      return !(await this.sessionDb.isTokenValid(tokenHash));
    } catch (error) {
      console.error('Error checking token blacklist:', error);
      return true; // Assume blacklisted on error for security
    }
  }
  
  /**
   * Generate JWT token for a user
   * @param user User object
   */
  generateToken(user: User & { id: string }): string {
    const payload = {
      id: user.id,
      email: user.email,
      libraryCardId: user.libraryCardId,
      isMinor: user.isMinor,
      iat: Math.floor(Date.now() / 1000)
    };
    
    return jwt.sign(payload, this.jwtSecret, { expiresIn: this.tokenExpiration } as any);
  }
  
  /**
   * Verify password against hashed password
   * @param password Plain text password
   * @param hashedPassword Hashed password
   */
  async verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }
  
  /**
   * Hash a password
   * @param password Plain text password
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.saltRounds);
  }
  
  /**
   * Initiate password reset process
   * @param email User email
   */
  async initiatePasswordReset(email: string): Promise<boolean> {
    try {
      // Check if the email exists in database
      const user = await this.userDb.findUserByEmail(email);
      
      if (!user) {
        // We don't want to reveal if an email exists or not for security reasons
        return true;
      }
      
      // Create reset token in database
      const resetToken = await this.passwordResetDb.createResetToken(email);
      
      // In a real implementation, we would send an email with the reset link
      console.log(`Password reset token for ${email}: ${resetToken}`);
      
      return true;
    } catch (error) {
      console.error('Password reset initiation error:', error);
      return false;
    }
  }
  
  /**
   * Validate a password reset token
   * @param token Reset token to validate
   */
  async validateResetToken(token: string): Promise<boolean> {
    try {
      const email = await this.passwordResetDb.validateResetToken(token);
      return email !== null;
    } catch (error) {
      console.error('Error validating reset token:', error);
      return false;
    }
  }
  
  /**
   * Complete password reset process
   * @param token Reset token
   * @param newPassword New password
   */
  async completePasswordReset(token: string, newPassword: string): Promise<boolean> {
    try {
      // Use the reset token (validates and deletes it)
      const email = await this.passwordResetDb.useResetToken(token);
      
      if (!email) {
        return false;
      }
      
      // Find the user in database
      const user = await this.userDb.findUserByEmail(email);
      
      if (!user) {
        return false;
      }
      
      // Hash the new password
      const hashedPassword = await this.hashPassword(newPassword);
      
      // Update the user's password in database
      const success = await this.userDb.updateUserPassword(user.id, hashedPassword);
      
      if (success) {
        // Revoke all existing sessions for security
        await this.sessionDb.revokeAllUserSessions(user.id);
      }
      
      return success;
    } catch (error) {
      console.error('Password reset completion error:', error);
      return false;
    }
  }
  
  /**
   * Get user by email (for testing purposes)
   * @param email User email
   */
  async getUserByEmail(email: string): Promise<(User & { id: string }) | null> {
    return await this.userDb.findUserByEmail(email);
  }
  
  /**
   * Get user by ID
   * @param userId User ID
   */
  async getUserById(userId: string): Promise<(User & { id: string }) | null> {
    return await this.userDb.findUserById(userId);
  }
  
  /**
   * Update user interests
   * @param userId User ID
   * @param interests Array of interests
   */
  async updateUserInterests(userId: string, interests: string[]): Promise<boolean> {
    return await this.userDb.updateUserInterests(userId, interests);
  }
  
  /**
   * Get authentication statistics
   */
  async getAuthStats(): Promise<{
    users: { totalUsers: number; minorUsers: number; usersWithInterests: number };
    sessions: { activeSessions: number; expiredSessions: number; totalSessions: number };
    resetTokens: { activeTokens: number; expiredTokens: number; totalTokens: number };
  }> {
    try {
      const [userStats, sessionStats, resetTokenStats] = await Promise.all([
        this.userDb.getUserStats(),
        this.sessionDb.getSessionStats(),
        this.passwordResetDb.getResetTokenStats()
      ]);
      
      return {
        users: userStats,
        sessions: sessionStats,
        resetTokens: resetTokenStats
      };
    } catch (error) {
      console.error('Error getting auth stats:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get authentication statistics', 500);
    }
  }
}