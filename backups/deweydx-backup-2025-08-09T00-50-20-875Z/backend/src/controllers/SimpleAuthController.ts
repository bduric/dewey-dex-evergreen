import { Request, Response, NextFunction } from 'express';
import { BaseController } from './BaseController';
import { ServiceContainer } from '../services/ServiceContainer';
import { ApiError } from '../utils/ApiError';
import { AuthRequest } from '@shared/types/user';

/**
 * Simple Authentication Controller for testing
 * Basic auth without ILS integration
 */
export class SimpleAuthController extends BaseController {
  
  protected initializeRoutes(): void {
    this.router.post('/register', this.asyncHandler(this.register.bind(this)));
    this.router.post('/login', this.asyncHandler(this.login.bind(this)));
    this.router.get('/profile', this.asyncHandler(this.getProfile.bind(this)));
  }

  /**
   * Register a new user
   */
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userData = req.body as AuthRequest;
      
      // Validate request data
      if (!userData.email || !userData.password || !userData.name) {
        throw new ApiError('VALIDATION_ERROR', 'Missing required fields: email, password, name', 400);
      }

      // Generate a library card ID if not provided
      if (!userData.libraryCardId) {
        userData.libraryCardId = this.generateLibraryCardId();
      }
      
      // Get auth service
      const authService = ServiceContainer.getInstance().getAuthService();
      
      // Register user
      const { user, token } = await authService.register(userData);
      
      // Return user data and token
      this.sendSuccess(res, {
        message: 'User registered successfully',
        user: {
          libraryCardId: user.libraryCardId,
          email: user.email,
          name: user.name,
          interests: user.interests
        },
        token
      }, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Login user
   */
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      
      // Validate request data
      if (!email || !password) {
        throw new ApiError('VALIDATION_ERROR', 'Email and password are required', 400);
      }
      
      // Get auth service
      const authService = ServiceContainer.getInstance().getAuthService();
      
      // Login user
      const { user, token } = await authService.login(email, password);
      
      // Return user data and token
      this.sendSuccess(res, {
        message: 'Login successful',
        user: {
          libraryCardId: user.libraryCardId,
          email: user.email,
          name: user.name,
          interests: user.interests
        },
        token
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get user profile
   */
  async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // This would normally get user from JWT token
      // For now, just return a placeholder
      this.sendSuccess(res, {
        message: 'Profile endpoint working',
        user: null
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Generate a library card ID
   */
  private generateLibraryCardId(): string {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    
    let result = '';
    // 3 random letters
    for (let i = 0; i < 3; i++) {
      result += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    result += '-';
    // 6 random numbers
    for (let i = 0; i < 6; i++) {
      result += numbers.charAt(Math.floor(Math.random() * numbers.length));
    }
    
    return result;
  }
}