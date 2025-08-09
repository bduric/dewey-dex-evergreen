import { BaseController } from './BaseController';
import { Request, Response, NextFunction } from 'express';

/**
 * Interface for Family Controller
 */
export interface IFamilyController extends BaseController {
  /**
   * Link minor account to parent account
   */
  linkMinorAccount(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get linked family accounts
   */
  getLinkedAccounts(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get family borrowing activity
   */
  getFamilyActivity(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Unlink minor account
   */
  unlinkMinorAccount(req: Request, res: Response, next: NextFunction): Promise<void>;
}