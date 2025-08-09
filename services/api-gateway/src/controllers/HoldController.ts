import { Response, NextFunction } from 'express';
import { HoldService } from '../services/HoldService';
import { CatalogService } from '../services/CatalogService';
import { ApiError } from '../utils/ApiError';
import { ApiResponse } from '@shared/types/api';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

/**
 * Controller for hold management
 */
export class HoldController {
  private holdService: HoldService;
  private catalogService: CatalogService;

  constructor() {
    this.holdService = new HoldService();
    this.catalogService = new CatalogService();
  }

  /**
   * Get user's holds
   * @route GET /users/holds
   */
  async getUserHolds(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const status = req.query.status as string;
      const holds = await this.holdService.getUserHolds(req.user.id, status);

      // Get catalog item details for each hold
      const holdsWithDetails = await Promise.all(
        holds.map(async (hold) => {
          try {
            const catalogItem = await this.catalogService.getItemById(hold.catalogItemId);
            return {
              ...hold,
              catalogItem,
            };
          } catch (error) {
            console.warn(`Could not fetch catalog item ${hold.catalogItemId}:`, error);
            return {
              ...hold,
              catalogItem: null,
            };
          }
        })
      );

      const response: ApiResponse<any> = {
        data: { holds: holdsWithDetails },
        success: true,
        timestamp: new Date().toISOString(),
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Place a hold on an item
   * @route POST /users/holds
   */
  async placeHold(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const { catalogItemId } = req.body;

      if (!catalogItemId) {
        throw new ApiError('VALIDATION_ERROR', 'Catalog item ID is required', 400);
      }

      // Check if item exists and is unavailable
      const item = await this.catalogService.getItemById(catalogItemId);
      if (!item) {
        throw new ApiError('NOT_FOUND', 'Item not found', 404);
      }

      if (item.availability.isAvailable && item.availability.availableCopies > 0) {
        throw new ApiError('BAD_REQUEST', 'Item is currently available for borrowing', 400);
      }

      const hold = await this.holdService.placeHold(req.user.id, catalogItemId);

      const response: ApiResponse<any> = {
        data: {
          hold,
          message: `Hold placed successfully. You are #${hold.position} in line.`,
          position: hold.position,
          estimatedAvailableDate: hold.estimatedAvailableDate,
        },
        success: true,
        timestamp: new Date().toISOString(),
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Cancel a hold
   * @route DELETE /users/holds/:id
   */
  async cancelHold(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const { id } = req.params;

      if (!id) {
        throw new ApiError('VALIDATION_ERROR', 'Hold ID is required', 400);
      }

      // Verify the hold belongs to the user
      const hold = await this.holdService.getHold(id);
      if (!hold) {
        throw new ApiError('NOT_FOUND', 'Hold not found', 404);
      }

      if (hold.userId !== req.user.id) {
        throw new ApiError('FORBIDDEN', 'You can only cancel your own holds', 403);
      }

      const cancelledHold = await this.holdService.cancelHold(id);

      const response: ApiResponse<any> = {
        data: {
          hold: cancelledHold,
          message: 'Hold cancelled successfully',
        },
        success: true,
        timestamp: new Date().toISOString(),
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get hold statistics for the user
   * @route GET /users/hold-stats
   */
  async getHoldStats(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const stats = await this.holdService.getHoldStats(req.user.id);

      const response: ApiResponse<any> = {
        data: stats,
        success: true,
        timestamp: new Date().toISOString(),
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }
}

export const holdController = new HoldController();