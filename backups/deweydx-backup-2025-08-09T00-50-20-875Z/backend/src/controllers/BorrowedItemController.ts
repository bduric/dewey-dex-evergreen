import { Response, NextFunction } from 'express';
import { ServiceContainer } from '../services/ServiceContainer';
import { BorrowedItemService } from '../services/BorrowedItemService';
import { CatalogService } from '../services/CatalogService';
import { ApiError } from '../utils/ApiError';
import { ApiResponse } from '@shared/types/api';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

/**
 * Controller for borrowed items management
 */
export class BorrowedItemController {
  private borrowedItemService: BorrowedItemService;
  private catalogService: CatalogService;

  constructor() {
    // Use the same instances from ServiceContainer to ensure callbacks are set
    const serviceContainer = ServiceContainer.getInstance();
    this.borrowedItemService = serviceContainer.getBorrowedItemService();
    this.catalogService = serviceContainer.getCatalogService();
  }

  /**
   * Get user's borrowed items
   * @route GET /users/borrowed-items
   */
  async getBorrowedItems(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const status = req.query.status as string;
      const borrowedItems = await this.borrowedItemService.getBorrowedItems(req.user.id, status);

      // Get catalog item details for each borrowed item
      const itemsWithDetails = await Promise.all(
        borrowedItems.map(async (borrowedItem) => {
          try {
            const catalogItem = await this.catalogService.getItemById(borrowedItem.catalogItemId);
            return {
              ...borrowedItem,
              catalogItem,
            };
          } catch (error) {
            console.warn(`Could not fetch catalog item ${borrowedItem.catalogItemId}:`, error);
            return {
              ...borrowedItem,
              catalogItem: null,
            };
          }
        })
      );

      const response: ApiResponse<any> = {
        data: { items: itemsWithDetails },
        success: true,
        timestamp: new Date().toISOString(),
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Renew a borrowed item
   * @route POST /users/borrowed-items/:id/renew
   */
  async renewItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const { id } = req.params;
      const { additionalDays = 30 } = req.body;

      if (!id) {
        throw new ApiError('VALIDATION_ERROR', 'Borrowed item ID is required', 400);
      }

      // Verify the borrowed item belongs to the user
      const borrowedItem = await this.borrowedItemService.getBorrowedItem(id);
      if (!borrowedItem) {
        throw new ApiError('NOT_FOUND', 'Borrowed item not found', 404);
      }

      if (borrowedItem.userId !== req.user.id) {
        throw new ApiError('FORBIDDEN', 'You can only renew your own items', 403);
      }

      const renewedItem = await this.borrowedItemService.renewItem(id, additionalDays);

      const response: ApiResponse<any> = {
        data: renewedItem,
        success: true,
        timestamp: new Date().toISOString(),
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Return a borrowed item
   * @route POST /users/borrowed-items/:id/return
   */
  async returnItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const { id } = req.params;

      if (!id) {
        throw new ApiError('VALIDATION_ERROR', 'Borrowed item ID is required', 400);
      }

      // Verify the borrowed item belongs to the user
      const borrowedItem = await this.borrowedItemService.getBorrowedItem(id);
      if (!borrowedItem) {
        throw new ApiError('NOT_FOUND', 'Borrowed item not found', 404);
      }

      if (borrowedItem.userId !== req.user.id) {
        throw new ApiError('FORBIDDEN', 'You can only return your own items', 403);
      }

      // Check availability before return
      try {
        const beforeAvailability = await this.catalogService.getCatalogDb().getCurrentAvailability(borrowedItem.catalogItemId);
        console.log(`Before return - "${beforeAvailability.title}": ${beforeAvailability.availability} copies available`);
      } catch (error) {
        console.warn('Could not check availability before return:', error);
      }

      const returnedItem = await this.borrowedItemService.returnItem(id);

      // Check availability after return (the callback should have updated it)
      // Add a small delay to ensure the callback completes
      setTimeout(async () => {
        try {
          const afterAvailability = await this.catalogService.getCatalogDb().getCurrentAvailability(returnedItem.catalogItemId);
          console.log(`After return - "${afterAvailability.title}": ${afterAvailability.availability} copies available`);
        } catch (error) {
          console.warn('Could not check availability after return:', error);
        }
      }, 100); // 100ms delay

      const response: ApiResponse<any> = {
        data: returnedItem,
        success: true,
        timestamp: new Date().toISOString(),
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get borrowing statistics for the user
   * @route GET /users/borrowing-stats
   */
  async getBorrowingStats(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user || !req.user.id) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }

      const stats = await this.borrowedItemService.getBorrowingStats(req.user.id);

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

export const borrowedItemController = new BorrowedItemController();