import { BaseController } from './BaseController';
import { Request, Response, NextFunction } from 'express';

/**
 * Interface for Recommendation Controller
 */
export interface IRecommendationController extends BaseController {
  /**
   * Get personalized recommendations for user
   */
  getForYou(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get similar items to a specific item
   */
  getSimilarItems(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get popular items with ratings
   */
  getTopTitles(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get recommendations by category
   */
  getByCategory(req: Request, res: Response, next: NextFunction): Promise<void>;
}