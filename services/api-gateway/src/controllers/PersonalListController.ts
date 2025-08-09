import { Response, NextFunction } from 'express';
import { ServiceContainer } from '../services/ServiceContainer';
import { ApiError } from '../utils/ApiError';
import { AddToListRequest, PersonalListResponse } from '@shared/types/user';
import { ApiResponse } from '@shared/types/api';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

/**
 * Personal List Controller
 * Handles user's personal list management
 */
export class PersonalListController {
  /**
   * Get user's personal list
   * @route GET /users/list
   */
  static async getList(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const userService = ServiceContainer.getInstance().getUserService();
      const items = await userService.getPersonalList(req.user.id);
      
      const response: ApiResponse<PersonalListResponse> = {
        data: { items },
        success: true,
        timestamp: new Date().toISOString()
      };
      
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Add item to personal list
   * @route POST /users/list
   */
  static async addToList(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const { itemId } = req.body as AddToListRequest;
      
      if (!itemId) {
        throw new ApiError('VALIDATION_ERROR', 'Item ID is required', 400);
      }
      
      const userService = ServiceContainer.getInstance().getUserService();
      const result = await userService.addToPersonalList(req.user.id, itemId);
      
      // Get the full item with details
      const items = await userService.getPersonalList(req.user.id);
      const addedItemWithDetails = items.find(item => item.catalogItemId === itemId);
      
      const response: ApiResponse<any> = {
        data: addedItemWithDetails || result,
        success: true,
        timestamp: new Date().toISOString()
      };
      
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Remove item from personal list
   * @route DELETE /users/list/:itemId
   */
  static async removeFromList(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const { itemId } = req.params;
      
      if (!itemId) {
        throw new ApiError('VALIDATION_ERROR', 'Item ID is required', 400);
      }
      
      const userService = ServiceContainer.getInstance().getUserService();
      const success = await userService.removeFromPersonalList(req.user.id, itemId);
      
      const response: ApiResponse<null> = {
        data: null,
        success: true,
        timestamp: new Date().toISOString()
      };
      
      res.status(success ? 200 : 404).json(response);
    } catch (error) {
      next(error);
    }
  }
}