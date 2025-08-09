import { Request, Response, NextFunction } from 'express';
import { ServiceContainer } from '../services/ServiceContainer';
import { ApiError } from '../utils/ApiError';
import { AuthRequest } from '@shared/types/user';
import { BaseController } from './BaseController';

/**
 * Enhanced Authentication Controller
 * Handles authentication with ILS integration
 */
export class EnhancedAuthController extends BaseController {
  
  protected initializeRoutes(): void {
    this.router.post('/register', this.asyncHandler(this.register.bind(this)));
    this.router.post('/verify-library-card', this.asyncHandler(this.verifyLibraryCard.bind(this)));
    this.router.post('/login-library-card', this.asyncHandler(this.loginWithLibraryCard.bind(this)));
    this.router.post('/register-existing-patron', this.asyncHandler(this.registerExistingPatron.bind(this)));
    this.router.post('/apply-library-card', this.asyncHandler(this.applyForLibraryCard.bind(this)));
    this.router.post('/complete-profile', this.asyncHandler(this.completeProfile.bind(this)));
  }

  /**
   * Register a new user with library card validation
   */
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userData = req.body as AuthRequest;
      
      // Validate request data
      if (!userData.email || !userData.password || !userData.libraryCardId || !userData.name) {
        throw new ApiError('VALIDATION_ERROR', 'Missing required fields', 400);
      }
      
      // Get services
      const authService = ServiceContainer.getInstance().getAuthService();
      const ilsService = ServiceContainer.getInstance().getIlsService();
      
      // Validate library card with ILS
      const isValidCard = await ilsService.validateLibraryCard(userData.libraryCardId);
      
      if (!isValidCard) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Library card ID is not valid or not found', 400);
      }
      
      // Register user
      const { user, token } = await authService.register(userData);
      
      // Return user data and token
      this.sendSuccess(res, {
        message: 'User registered successfully',
        user: {
          id: user.libraryCardId,
          email: user.email,
          name: user.name,
          libraryCardId: user.libraryCardId,
          interests: user.interests
        },
        token
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Verify library card and PIN with ILS
   */
  async verifyLibraryCard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { libraryCardId, pin } = req.body;
      
      // Validate request data
      if (!libraryCardId || !pin) {
        throw new ApiError('VALIDATION_ERROR', 'Library card ID and PIN are required', 400);
      }
      
      // Get ILS service
      const ilsService = ServiceContainer.getInstance().getIlsService() as any; // Using 'any' to access the enhanced methods
      
      // Authenticate patron with ILS
      try {
        const patronData = await ilsService.authenticatePatron(libraryCardId, pin);
        
        // Return patron data
        this.sendSuccess(res, {
          valid: true,
          patronInfo: {
            name: patronData.patronInfo.name,
            email: patronData.patronInfo.email,
            status: patronData.patronInfo.status
          }
        });
      } catch (error) {
        // If authentication fails, return invalid
        this.sendSuccess(res, {
          valid: false,
          message: 'Invalid library card ID or PIN'
        });
      }
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Login with library card and PIN
   */
  async loginWithLibraryCard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { libraryCardId, pin } = req.body;
      
      // Validate request data
      if (!libraryCardId || !pin) {
        throw new ApiError('VALIDATION_ERROR', 'Library card ID and PIN are required', 400);
      }
      
      // Get services
      const authService = ServiceContainer.getInstance().getAuthService();
      const ilsService = ServiceContainer.getInstance().getIlsService() as any; // Using 'any' to access the enhanced methods
      
      // Authenticate patron with ILS
      const patronData = await ilsService.authenticatePatron(libraryCardId, pin);
      
      // For now, we'll assume this is a new user since getUserByEmail is not available
      // TODO: Implement user lookup by email in AuthService
      const user = null;
      
      // TODO: Implement proper user lookup
      // For now, always treat as new user
      if (false) {
        // This block is disabled until proper user lookup is implemented
      } else {
        // User doesn't exist in our system yet, but is a valid library patron
        // Return patron data with isFirstLogin flag
        this.sendSuccess(res, {
          message: 'Valid library credentials, profile completion required',
          patronInfo: {
            name: patronData.patronInfo.name,
            email: patronData.patronInfo.email,
            libraryCardId: libraryCardId
          },
          token: '', // No token yet since user needs to complete profile
          isFirstLogin: true
        });
      }
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Register an existing library patron
   */
  async registerExistingPatron(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { libraryCardId, pin, email, password } = req.body;
      
      // Validate request data
      if (!libraryCardId || !pin || !email || !password) {
        throw new ApiError('VALIDATION_ERROR', 'Missing required fields', 400);
      }
      
      // Get services
      const authService = ServiceContainer.getInstance().getAuthService();
      const ilsService = ServiceContainer.getInstance().getIlsService() as any; // Using 'any' to access the enhanced methods
      
      // Authenticate patron with ILS
      const patronData = await ilsService.authenticatePatron(libraryCardId, pin);
      
      // Create user in our system
      const userData: AuthRequest = {
        libraryCardId,
        email,
        password,
        name: patronData.patronInfo.name
      };
      
      const { user, token } = await authService.register(userData);
      
      // Return user data and token
      this.sendSuccess(res, {
        message: 'User registered successfully',
        user: {
          id: user.libraryCardId,
          email: user.email,
          name: user.name,
          libraryCardId: user.libraryCardId,
          interests: user.interests
        },
        token
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Apply for a new library card
   */
  async applyForLibraryCard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        name,
        email,
        password,
        address,
        city,
        state,
        zipCode,
        phone,
        birthdate
      } = req.body;
      
      // Validate request data
      if (!name || !email || !password || !address || !city || !state || !zipCode || !phone) {
        throw new ApiError('VALIDATION_ERROR', 'Missing required fields', 400);
      }
      
      // Get ILS service
      const ilsService = ServiceContainer.getInstance().getIlsService() as any; // Using 'any' to access the enhanced methods
      
      // Submit application to ILS
      const applicationResult = await ilsService.registerNewPatron({
        name,
        email,
        address,
        city,
        state,
        zipCode,
        phone,
        birthdate
      });
      
      // Return application result
      this.sendSuccess(res, {
        success: true,
        applicationId: applicationResult.applicationId,
        status: applicationResult.status,
        message: applicationResult.message
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Complete profile for first-time library card users
   */
  async completeProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { libraryCardId, email, password } = req.body;
      
      // Validate request data
      if (!libraryCardId || !email || !password) {
        throw new ApiError('VALIDATION_ERROR', 'Missing required fields', 400);
      }
      
      // Get services
      const authService = ServiceContainer.getInstance().getAuthService();
      const ilsService = ServiceContainer.getInstance().getIlsService();
      
      // Validate library card with ILS
      const isValidCard = await ilsService.validateLibraryCard(libraryCardId);
      
      if (!isValidCard) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Library card ID is not valid or not found', 400);
      }
      
      // Get patron info from ILS
      const patronInfo = await ilsService.getPatronInfo(libraryCardId);
      
      // Create user in our system
      const userData: AuthRequest = {
        libraryCardId,
        email,
        password,
        name: patronInfo.name
      };
      
      const { user, token } = await authService.register(userData);
      
      // Return user data and token
      this.sendSuccess(res, {
        message: 'Profile completed successfully',
        user: {
          id: user.libraryCardId,
          email: user.email,
          name: user.name,
          libraryCardId: user.libraryCardId,
          interests: user.interests
        },
        token
      });
    } catch (error) {
      next(error);
    }
  }
}