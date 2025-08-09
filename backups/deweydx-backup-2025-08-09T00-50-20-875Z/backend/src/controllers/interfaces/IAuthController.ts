import { BaseController } from './BaseController';
import { Request, Response, NextFunction } from 'express';

/**
 * Interface for Authentication Controller
 */
export interface IAuthController extends BaseController {
  /**
   * Register a new user
   */
  register(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Login a user
   */
  login(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Verify JWT token
   */
  verifyToken(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Initiate password reset
   */
  resetPassword(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Complete password reset
   */
  completePasswordReset(req: Request, res: Response, next: NextFunction): Promise<void>;
}