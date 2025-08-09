import { BaseService } from './BaseService';
import { User } from '../../models/User';
import { AuthRequest } from '@shared/types/user';

/**
 * Interface for Authentication Service
 * Handles user authentication, registration, and token management
 */
export interface IAuthService extends BaseService {
  /**
   * Register a new user
   * @param userData User registration data
   */
  register(userData: AuthRequest): Promise<{ user: User; token: string }>;
  
  /**
   * Authenticate a user
   * @param email User email
   * @param password User password
   */
  login(email: string, password: string): Promise<{ user: User; token: string }>;
  
  /**
   * Generate JWT token for a user
   * @param user User object
   */
  generateToken(user: User & { id: string }): string;
  
  /**
   * Verify password against hashed password
   * @param password Plain text password
   * @param hashedPassword Hashed password
   */
  verifyPassword(password: string, hashedPassword: string): Promise<boolean>;
  
  /**
   * Hash a password
   * @param password Plain text password
   */
  hashPassword(password: string): Promise<string>;
  
  /**
   * Initiate password reset process
   * @param email User email
   */
  initiatePasswordReset(email: string): Promise<boolean>;
  
  /**
   * Complete password reset process
   * @param token Reset token
   * @param newPassword New password
   */
  completePasswordReset(token: string, newPassword: string): Promise<boolean>;
  
  /**
   * Logout a user by blacklisting their token
   * @param token JWT token to blacklist
   */
  logout(token: string): Promise<boolean>;
  
  /**
   * Check if a token is blacklisted
   * @param token JWT token to check
   */
  isTokenBlacklisted(token: string): Promise<boolean>;
  
  /**
   * Validate password reset token
   * @param token Reset token to validate
   */
  validateResetToken(token: string): Promise<boolean>;
}