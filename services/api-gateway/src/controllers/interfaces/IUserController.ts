import { BaseController } from './BaseController';
import { Request, Response, NextFunction } from 'express';

/**
 * Interface for User Controller
 */
export interface IUserController extends BaseController {
  /**
   * Get user profile
   */
  getProfile(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Update user profile
   */
  updateProfile(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Set user interests
   */
  setInterests(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get user's personal list
   */
  getPersonalList(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Add item to personal list
   */
  addToPersonalList(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Remove item from personal list
   */
  removeFromPersonalList(req: Request, res: Response, next: NextFunction): Promise<void>;
}