import { Request, Response } from 'express';
import { recommendationService } from '../services/RecommendationService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { ServiceContainer } from '../services/ServiceContainer';

/**
 * Controller for recommendation-related endpoints
 */
export class RecommendationController {
  /**
   * Get similar items (More Like This)
   * @param req Express request
   * @param res Express response
   */
  async getSimilarItems(req: Request, res: Response): Promise<void> {
    try {
      // Support both 'id' and 'itemId' parameters for backward compatibility
      const itemId = req.params.itemId || req.params.id;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 5;
      
      if (!itemId) {
        res.status(400).json({ error: 'Item ID is required' });
        return;
      }
      
      if (isNaN(limit) || limit < 1 || limit > 20) {
        res.status(400).json({ error: 'Limit must be a number between 1 and 20' });
        return;
      }
      
      const similarItems = await recommendationService.getSimilarItems(itemId, limit);
      res.status(200).json({ items: similarItems });
    } catch (error) {
      console.error('Error getting similar items:', error);
      
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: 'Item not found' });
        return;
      }
      
      res.status(500).json({ error: 'Failed to retrieve similar items' });
    }
  }
  
  /**
   * Get personalized recommendations for the authenticated user
   * @param req Express request (authenticated)
   * @param res Express response
   */
  async getPersonalizedRecommendations(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      
      if (!userId) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      
      if (isNaN(limit) || limit < 1 || limit > 50) {
        res.status(400).json({ error: 'Limit must be a number between 1 and 50' });
        return;
      }
      
      // Get user data to access interests
      const userService = ServiceContainer.getInstance().getUserService();
      const user = await userService.getUserProfile(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      
      const recommendations = await recommendationService.getPersonalizedRecommendations(user, limit);
      res.status(200).json({ items: recommendations });
    } catch (error) {
      console.error('Error getting personalized recommendations:', error);
      res.status(500).json({ error: 'Failed to retrieve personalized recommendations' });
    }
  }
  
  /**
   * Get popular items
   * @param req Express request
   * @param res Express response
   */
  async getPopularItems(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      
      if (isNaN(limit) || limit < 1 || limit > 50) {
        res.status(400).json({ error: 'Limit must be a number between 1 and 50' });
        return;
      }
      
      const items = await recommendationService.getPopularItems(limit);
      res.status(200).json({ items });
    } catch (error) {
      console.error('Error getting popular items:', error);
      res.status(500).json({ error: 'Failed to retrieve popular items' });
    }
  }
  
  /**
   * Get recommendations by category
   * @param req Express request
   * @param res Express response
   */
  async getRecommendationsByCategory(req: Request, res: Response): Promise<void> {
    try {
      const category = req.params.category;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      
      if (!category) {
        res.status(400).json({ error: 'Category is required' });
        return;
      }
      
      if (isNaN(limit) || limit < 1 || limit > 50) {
        res.status(400).json({ error: 'Limit must be a number between 1 and 50' });
        return;
      }
      
      const recommendations = await recommendationService.getRecommendationsByCategory(category, limit);
      console.log(`RecommendationController: Returning ${recommendations.length} items for category "${category}" with limit ${limit}`);
      res.status(200).json({ items: recommendations });
    } catch (error) {
      console.error('Error getting category recommendations:', error);
      res.status(500).json({ error: 'Failed to retrieve category recommendations' });
    }
  }
  
  /**
   * Get trending items
   * @param req Express request
   * @param res Express response
   */
  async getTrendingItems(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const days = req.query.days ? parseInt(req.query.days as string) : 30;
      
      if (isNaN(limit) || limit < 1 || limit > 50) {
        res.status(400).json({ error: 'Limit must be a number between 1 and 50' });
        return;
      }
      
      if (isNaN(days) || days < 1 || days > 365) {
        res.status(400).json({ error: 'Days must be a number between 1 and 365' });
        return;
      }
      
      const trendingItems = await recommendationService.getTrendingItems(limit, days);
      res.status(200).json({ items: trendingItems });
    } catch (error) {
      console.error('Error getting trending items:', error);
      res.status(500).json({ error: 'Failed to retrieve trending items' });
    }
  }
  

}

// Export a singleton instance
export const recommendationController = new RecommendationController();