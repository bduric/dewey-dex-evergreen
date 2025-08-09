import { BaseController } from './BaseController';
import { Request, Response, NextFunction } from 'express';

/**
 * Interface for Catalog Controller
 */
export interface ICatalogController extends BaseController {
  /**
   * Get catalog item by ID
   */
  getItem(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Search catalog items
   */
  searchItems(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get catalog categories
   */
  getCategories(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get new arrivals
   */
  getNewArrivals(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Borrow an item
   */
  borrowItem(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Place hold on an item
   */
  placeHold(req: Request, res: Response, next: NextFunction): Promise<void>;
}