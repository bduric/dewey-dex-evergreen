import { Response, NextFunction } from 'express';
import { ServiceContainer } from '../services/ServiceContainer';
import { ApiError } from '../utils/ApiError';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

/**
 * User Controller
 * Handles user profile and personal list management
 */
export class UserController {
  /**
   * Get user profile
   * @route GET /users/profile
   */
  static async getProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const userService = ServiceContainer.getInstance().getUserService();
      const userProfile = await userService.getUserProfile(req.user.id);
      
      // Remove sensitive data before sending response
      const { hashedPassword, ...profileWithoutPassword } = userProfile;
      
      res.status(200).json({
        data: profileWithoutPassword,
        message: 'User profile retrieved successfully'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Update user profile
   * @route PUT /users/profile
   */
  static async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const userService = ServiceContainer.getInstance().getUserService();
      const updatedProfile = await userService.updateUserProfile(req.user.id, req.body);
      
      // Remove sensitive data before sending response
      const { hashedPassword, ...profileWithoutPassword } = updatedProfile;
      
      res.status(200).json({
        data: profileWithoutPassword,
        message: 'User profile updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Set user interests
   * @route PUT /users/interests
   */
  static async setInterests(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const { interests } = req.body;
      
      if (!interests || !Array.isArray(interests)) {
        throw new ApiError('VALIDATION_ERROR', 'Interests must be provided as an array', 400);
      }
      
      const userService = ServiceContainer.getInstance().getUserService();
      const updatedProfile = await userService.setUserInterests(req.user.id, interests);
      
      // Remove sensitive data before sending response
      const { hashedPassword, ...profileWithoutPassword } = updatedProfile;
      
      res.status(200).json({
        data: profileWithoutPassword,
        message: 'User interests updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}