import { Request, Response, NextFunction } from 'express';
import { ServiceContainer } from '../services/ServiceContainer';
import { ApiError } from '../utils/ApiError';
// import { validateRegistration, validateLogin } from '@shared/utils/validation'; // Temporarily disabled
// import { isValidPassword } from '@shared/utils/validation'; // Temporarily disabled
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { auditLogService } from '../services/AuditLogService';

/**
 * Authentication Controller
 * Handles authentication-related HTTP requests
 */
export class AuthController {
  /**
   * Register a new user
   * @route POST /auth/register
   */
  static async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const authService = ServiceContainer.getInstance().getAuthService();
      const { user, token } = await authService.register(req.body);
      
      // Remove sensitive data before sending response
      const { hashedPassword, ...userWithoutPassword } = user;
      
      res.status(201).json({
        data: {
          user: userWithoutPassword,
          token
        },
        message: 'User registered successfully'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Authenticate a user
   * @route POST /auth/login
   */
  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      
      // Check if test auth is enabled
      if (process.env.USE_TEST_AUTH === 'true') {
        // Test users for development
        const testUsers = [
          {
            id: 'user-1',
            libraryCardId: '1234567890',
            email: 'test@example.com',
            name: 'Test User',
            password: 'Password123!',
            interests: ['Fiction', 'Fantasy', 'Science'],
            isMinor: false
          },
          {
            id: 'user-2',
            libraryCardId: '9876543210',
            email: 'minor@example.com',
            name: 'Minor User',
            password: 'MinorPass123!',
            interests: ['Young Adult', 'Adventure'],
            isMinor: true,
            parentUserId: 'user-1'
          }
        ];
        
        const user = testUsers.find(u => u.email === email && u.password === password);
        if (!user) {
          res.status(401).json({
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid email or password'
            }
          });
          return;
        }
        
        // Remove password from response
        const { password: _, ...userWithoutPassword } = user;
        
        res.status(200).json({
          data: {
            user: userWithoutPassword,
            token: `test-token-${user.id}`
          },
          message: 'Login successful (test mode)'
        });
        return;
      }
      
      // Production auth service
      const authService = ServiceContainer.getInstance().getAuthService();
      const { user, token } = await authService.login(email, password);
      
      // Remove sensitive data before sending response
      const { hashedPassword, ...userWithoutPassword } = user;
      
      res.status(200).json({
        data: {
          user: userWithoutPassword,
          token
        },
        message: 'Login successful'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Logout a user
   * @route POST /auth/logout
   */
  static async logout(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.token) {
        throw new ApiError('INVALID_REQUEST', 'No token provided', 400);
      }
      
      const authService = ServiceContainer.getInstance().getAuthService();
      const success = await authService.logout(req.token);
      
      if (success) {
        res.status(200).json({
          data: null,
          message: 'Logout successful'
        });
      } else {
        throw new ApiError('LOGOUT_FAILED', 'Failed to logout', 500);
      }
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Verify JWT token
   * @route GET /auth/verify-token
   */
  static async verifyToken(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      // The token is already verified by the auth middleware if we reach this point
      res.status(200).json({
        data: {
          valid: true,
          user: req.user
        },
        message: 'Token is valid'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Initiate password reset
   * @route POST /auth/reset-password
   */
  static async initiatePasswordReset(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email } = req.body;
      
      if (!email) {
        throw new ApiError('VALIDATION_ERROR', 'Email is required', 400);
      }
      
      const authService = ServiceContainer.getInstance().getAuthService();
      await authService.initiatePasswordReset(email);
      
      // Always return success to prevent email enumeration
      res.status(200).json({
        data: null,
        message: 'If the email exists, a password reset link has been sent'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Validate password reset token
   * @route GET /auth/reset-password/validate/:token
   */
  static async validateResetToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;
      
      if (!token) {
        throw new ApiError('VALIDATION_ERROR', 'Token is required', 400);
      }
      
      const authService = ServiceContainer.getInstance().getAuthService();
      const isValid = await authService.validateResetToken(token);
      
      res.status(200).json({
        data: {
          valid: isValid
        },
        message: isValid ? 'Token is valid' : 'Token is invalid or expired'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Complete password reset
   * @route POST /auth/reset-password/complete
   */
  static async completePasswordReset(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        throw new ApiError('VALIDATION_ERROR', 'Token and new password are required', 400);
      }
      
      // Validate password strength (simplified validation)
      if (!newPassword || newPassword.length < 8) {
        throw new ApiError('VALIDATION_ERROR', 'Password must be at least 8 characters', 400);
      }
      
      const authService = ServiceContainer.getInstance().getAuthService();
      const success = await authService.completePasswordReset(token, newPassword);
      
      if (!success) {
        throw new ApiError('INVALID_TOKEN', 'Invalid or expired token', 400);
      }
      
      res.status(200).json({
        data: null,
        message: 'Password has been reset successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Upload ID image for processing
   * @route POST /auth/upload-id
   */
  static async uploadID(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // Create audit context
      const auditContext = {
        userId: req.body.userId,
        sessionId: req.sessionID,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.get('User-Agent'),
        requestId: req.headers['x-request-id'] as string
      };
      // Check if file was uploaded
      if (!req.file) {
        throw new ApiError('VALIDATION_ERROR', 'No ID image file provided', 400);
      }

      const file = req.file;
      
      // Validate file size (additional check beyond multer)
      if (file.size > 10 * 1024 * 1024) {
        throw new ApiError('FILE_TOO_LARGE', 'File size exceeds 10MB limit', 413);
      }

      // Validate file type (additional check beyond multer)
      const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/heic', 'image/heif', 'application/octet-stream'];
      const filename = file.originalname?.toLowerCase() || '';
      const isHeicByExtension = filename.endsWith('.heic') || filename.endsWith('.heif');
      
      if (!allowedMimeTypes.includes(file.mimetype.toLowerCase()) && !isHeicByExtension) {
        throw new ApiError('INVALID_FILE_TYPE', `Unsupported file format "${file.mimetype}" for file "${file.originalname}". Please use JPG, PNG, or HEIC.`, 415);
      }

      // Check for empty file
      if (file.size === 0) {
        throw new ApiError('EMPTY_FILE', 'The uploaded file appears to be empty', 400);
      }

      // Get optional userId from request body
      const { userId } = req.body;

      // Get ID processing service from container
      const idProcessingService = ServiceContainer.getInstance().getIDProcessingService();
      
      // Process the ID image through the async queue
      const result = await idProcessingService.processIDImage({
        imageBuffer: file.buffer,
        fileName: file.originalname,
        mimeType: file.mimetype,
        userId: userId || undefined
      }, auditContext);

      res.status(200).json({
        success: true,
        data: {
          imageId: result.imageId,
          extractedData: result.extractedData,
          processingTime: result.processingTimeMs
        },
        message: 'ID image processed successfully'
      });
    } catch (error) {
      // Enhanced error handling for specific error types
      if (error instanceof Error) {
        // Handle OCR-specific errors
        if (error.message.includes('OCR_SERVICE_UNAVAILABLE')) {
          const apiError = new ApiError('OCR_SERVICE_UNAVAILABLE', 'ID processing service is temporarily unavailable. Please try again in a few minutes.', 503);
          apiError.isRetryable = true;
          return next(apiError);
        }
        
        if (error.message.includes('OCR_QUOTA_EXCEEDED')) {
          const apiError = new ApiError('OCR_QUOTA_EXCEEDED', 'Daily processing limit reached. Please try again tomorrow.', 429);
          apiError.isRetryable = false;
          return next(apiError);
        }
        
        if (error.message.includes('OCR_NO_TEXT_DETECTED')) {
          const apiError = new ApiError('OCR_NO_TEXT_DETECTED', 'No text detected in your ID image. Please ensure the image is clear and try again.', 422);
          apiError.isRetryable = false;
          return next(apiError);
        }
        
        if (error.message.includes('OCR_INVALID_IMAGE')) {
          const apiError = new ApiError('OCR_INVALID_IMAGE', 'The image format is not supported or the image is corrupted. Please try uploading a different image.', 422);
          apiError.isRetryable = false;
          return next(apiError);
        }
        
        if (error.message.includes('OCR_AUTHENTICATION_ERROR')) {
          const apiError = new ApiError('OCR_AUTHENTICATION_ERROR', 'There was a problem with our ID processing service. Please contact support.', 500);
          apiError.isRetryable = false;
          return next(apiError);
        }
        
        if (error.message.includes('OCR_CONFIGURATION_ERROR')) {
          const apiError = new ApiError('OCR_CONFIGURATION_ERROR', 'Our ID processing service is not properly configured. Please contact support.', 500);
          apiError.isRetryable = false;
          return next(apiError);
        }
        
        // Handle network/timeout errors
        if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT') || error.message.includes('ECONNRESET')) {
          const apiError = new ApiError('PROCESSING_TIMEOUT', 'Processing timeout - the operation took too long. Please try again.', 408);
          apiError.isRetryable = true;
          return next(apiError);
        }
        
        // Handle network connectivity errors
        if (error.message.includes('ENOTFOUND') || error.message.includes('ECONNREFUSED') || error.message.includes('Network error')) {
          const apiError = new ApiError('NETWORK_ERROR', 'Network error occurred while processing your ID. Please check your connection and try again.', 503);
          apiError.isRetryable = true;
          return next(apiError);
        }
        
        // Handle memory/resource errors
        if (error.message.includes('out of memory') || error.message.includes('ENOMEM')) {
          const apiError = new ApiError('RESOURCE_ERROR', 'Server is temporarily overloaded. Please try again in a few minutes.', 503);
          apiError.isRetryable = true;
          return next(apiError);
        }
        
        // Handle image processing errors
        if (error.message.includes('Sharp') || error.message.includes('image processing')) {
          const apiError = new ApiError('IMAGE_PROCESSING_ERROR', 'Unable to process the image. Please try a different image format or quality.', 422);
          apiError.isRetryable = false;
          return next(apiError);
        }
      }
      
      // Log unexpected errors for debugging
      console.error('Unexpected error in ID upload:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      });
      
      next(error);
    }
  }

  /**
   * Get ID processing queue status
   * @route GET /auth/upload-id/queue-status
   */
  static async getQueueStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idProcessingService = ServiceContainer.getInstance().getIDProcessingService() as any;
      
      // Check if the service has queue stats method
      if (typeof idProcessingService.getQueueStats === 'function') {
        const stats = idProcessingService.getQueueStats();
        
        res.status(200).json({
          success: true,
          data: {
            queueLength: stats.queueLength,
            currentlyProcessing: stats.currentlyProcessing,
            maxConcurrentProcessing: stats.maxConcurrentProcessing,
            timestamp: new Date().toISOString()
          },
          message: 'Queue status retrieved successfully'
        });
      } else {
        res.status(200).json({
          success: true,
          data: {
            queueLength: 0,
            currentlyProcessing: 0,
            maxConcurrentProcessing: 1,
            timestamp: new Date().toISOString(),
            note: 'Queue not available in current service implementation'
          },
          message: 'Queue status retrieved successfully'
        });
      }
    } catch (error) {
      next(error);
    }
  }
}