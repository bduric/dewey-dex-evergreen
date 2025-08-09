import { Request, Response } from 'express';
import { catalogService } from '../services/CatalogService';
import { createDefaultSearchOptions } from '../utils/catalogUtils';
import { CatalogSearchOptions } from '@shared/types/catalog';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

// Simple in-memory cache for categories
let categoriesCache: { data: string[]; timestamp: number } | null = null;
const CATEGORIES_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Controller for catalog-related endpoints
 */
export class CatalogController {
  /**
   * Get a catalog item by ID
   * @param req Express request
   * @param res Express response
   */
  async getItemById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({ error: 'Item ID is required' });
        return;
      }
      
      const item = await catalogService.getItemById(id);
      
      if (!item) {
        res.status(404).json({ error: 'Item not found' });
        return;
      }
      
      res.status(200).json(item);
    } catch (error) {
      console.error('Error getting catalog item:', error);
      res.status(500).json({ error: 'Failed to retrieve catalog item' });
    }
  }
  
  /**
   * Search catalog items
   * @param req Express request
   * @param res Express response
   */
  async searchItems(req: Request, res: Response): Promise<void> {
    try {
      // Parse search options from query parameters
      const options: CatalogSearchOptions = {
        ...createDefaultSearchOptions(),
        query: req.query.query as string,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
        offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
        sort: req.query.sort as any,
        order: req.query.order as any
      };
      
      // Parse filters if provided
      if (req.query.filters) {
        try {
          const filters = JSON.parse(req.query.filters as string);
          options.filters = filters;
        } catch (error) {
          res.status(400).json({ error: 'Invalid filters format' });
          return;
        }
      }
      
      // Validate sort and order
      if (options.sort && !['title', 'author', 'year', 'popularity', 'added_date'].includes(options.sort)) {
        res.status(400).json({ error: 'Invalid sort field' });
        return;
      }
      
      if (options.order && !['asc', 'desc'].includes(options.order)) {
        res.status(400).json({ error: 'Invalid sort order' });
        return;
      }
      
      const results = await catalogService.searchItems(options);
      res.status(200).json(results);
    } catch (error) {
      console.error('Error searching catalog:', error);
      res.status(500).json({ error: 'Failed to search catalog' });
    }
  }
  
  /**
   * Get all available categories
   * @param req Express request
   * @param res Express response
   */
  async getCategories(req: Request, res: Response): Promise<void> {
    try {
      console.log('CatalogController: getCategories called');
      
      // Check cache first
      const now = Date.now();
      if (categoriesCache && (now - categoriesCache.timestamp) < CATEGORIES_CACHE_TTL) {
        console.log('CatalogController: returning cached categories');
        res.status(200).json({ categories: categoriesCache.data });
        return;
      }
      
      const categories = await catalogService.getCategories();
      console.log('CatalogController: categories from service:', categories);
      
      // Update cache
      categoriesCache = {
        data: categories,
        timestamp: now
      };
      
      const response = { categories };
      console.log('CatalogController: sending response:', response);
      res.status(200).json(response);
    } catch (error) {
      console.error('Error getting categories:', error);
      res.status(500).json({ error: 'Failed to retrieve categories' });
    }
  }
  
  /**
   * Get new arrivals
   * @param req Express request
   * @param res Express response
   */
  async getNewArrivals(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      
      if (isNaN(limit) || limit < 1 || limit > 50) {
        res.status(400).json({ error: 'Limit must be a number between 1 and 50' });
        return;
      }
      
      const items = await catalogService.getNewArrivals(limit);
      res.status(200).json({ items });
    } catch (error) {
      console.error('Error getting new arrivals:', error);
      res.status(500).json({ error: 'Failed to retrieve new arrivals' });
    }
  }
  
  /**
   * Borrow a catalog item
   * @param req Express request (authenticated)
   * @param res Express response
   */
  async borrowItem(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!id) {
        res.status(400).json({ error: 'Item ID is required' });
        return;
      }
      
      if (!userId) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      
      // Check real-time availability first
      try {
        const availabilityCheck = await catalogService.checkAvailability(id);
        
        if (!availabilityCheck.availability.isAvailable || availabilityCheck.availability.availableCopies <= 0) {
          res.status(400).json({ 
            error: 'Item is not available for borrowing',
            availability: availabilityCheck.availability
          });
          return;
        }
      } catch (availabilityError) {
        // If availability check fails due to ILS issues, provide a clear error
        if (availabilityError instanceof Error && availabilityError.message.includes('ILS')) {
          res.status(503).json({ 
            error: 'Unable to verify availability. The library system is currently unavailable.',
            details: availabilityError.message,
            retryAfter: 300 // Suggest retry after 5 minutes
          });
          return;
        }
        
        throw availabilityError; // Re-throw other errors
      }
      
      // Process the borrow request
      console.log(`Attempting to borrow item ${id} for user ${userId}`);
      const result = await catalogService.borrowItem(id, userId);
      console.log(`Successfully borrowed item ${id}:`, result);
      
      res.status(200).json({
        success: true,
        message: 'Item borrowed successfully',
        dueDate: result.dueDate,
        transactionId: result.transactionId,
        item: result.item
      });
    } catch (error) {
      console.error('Error borrowing item:', error);
      console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      
      // Handle specific error cases
      if (error instanceof Error) {
        if (error.message.includes('not found')) {
          res.status(404).json({ error: 'Item not found' });
          return;
        } else if (error.message.includes('not available')) {
          res.status(400).json({ error: 'Item is not available for borrowing' });
          return;
        } else if (error.message.includes('already borrowed')) {
          res.status(400).json({ error: 'You have already borrowed this item' });
          return;
        } else if (error.message.includes('borrowing limit')) {
          res.status(400).json({ error: error.message });
          return;
        } else if (error.message.includes('ILS')) {
          res.status(503).json({ 
            error: 'Library system integration is currently unavailable',
            details: error.message,
            retryAfter: 300 // Suggest retry after 5 minutes
          });
          return;
        }
      }
      
      // Generic error
      res.status(500).json({ 
        error: 'Failed to borrow item',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
  
  /**
   * Place a hold on a catalog item
   * @param req Express request (authenticated)
   * @param res Express response
   */
  async placeHold(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!id) {
        res.status(400).json({ error: 'Item ID is required' });
        return;
      }
      
      if (!userId) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      
      // Check real-time availability first
      try {
        const availabilityCheck = await catalogService.checkAvailability(id);
        
        // If the item is available, suggest borrowing instead of placing a hold
        if (availabilityCheck.availability.isAvailable && availabilityCheck.availability.availableCopies > 0) {
          res.status(400).json({ 
            error: 'Item is currently available for borrowing. No need to place a hold.',
            availability: availabilityCheck.availability,
            suggestion: 'Use the borrow endpoint instead'
          });
          return;
        }
      } catch (availabilityError) {
        // If availability check fails due to ILS issues, provide a clear error
        if (availabilityError instanceof Error && availabilityError.message.includes('ILS')) {
          res.status(503).json({ 
            error: 'Unable to verify availability. The library system is currently unavailable.',
            details: availabilityError.message,
            retryAfter: 300 // Suggest retry after 5 minutes
          });
          return;
        }
        
        throw availabilityError; // Re-throw other errors
      }
      
      // Process the hold request
      const result = await catalogService.placeHold(id, userId);
      
      res.status(200).json({
        success: true,
        message: 'Hold placed successfully',
        holdPosition: result.holdPosition,
        estimatedAvailabilityDate: result.estimatedAvailabilityDate,
        item: result.item
      });
    } catch (error) {
      console.error('Error placing hold:', error);
      
      // Handle specific error cases
      if (error instanceof Error) {
        if (error.message.includes('not found')) {
          res.status(404).json({ error: 'Item not found' });
          return;
        } else if (error.message.includes('currently available')) {
          res.status(400).json({ 
            error: 'Item is currently available for borrowing. No need to place a hold.',
            suggestion: 'Use the borrow endpoint instead'
          });
          return;
        } else if (error.message.includes('ILS')) {
          res.status(503).json({ 
            error: 'Library system integration is currently unavailable',
            details: error.message,
            retryAfter: 300 // Suggest retry after 5 minutes
          });
          return;
        }
      }
      
      // Generic error
      res.status(500).json({ error: 'Failed to place hold' });
    }
  }
  
  /**
   * Check real-time availability of an item
   * @param req Express request
   * @param res Express response
   */
  async checkAvailability(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({ error: 'Item ID is required' });
        return;
      }
      
      const result = await catalogService.checkAvailability(id);
      
      res.status(200).json({
        item: {
          id: result.item.id,
          title: result.item.title,
          itemType: result.item.itemType
        },
        availability: result.availability
      });
    } catch (error) {
      console.error('Error checking availability:', error);
      
      // Handle specific error cases
      if (error instanceof Error) {
        if (error.message.includes('not found')) {
          res.status(404).json({ error: 'Item not found' });
          return;
        } else if (error.message.includes('ILS')) {
          res.status(503).json({ 
            error: 'Library system integration is currently unavailable',
            details: error.message,
            retryAfter: 300 // Suggest retry after 5 minutes
          });
          return;
        }
      }
      
      // Generic error
      res.status(500).json({ error: 'Failed to check availability' });
    }
  }
}

// Export a singleton instance
export const catalogController = new CatalogController();