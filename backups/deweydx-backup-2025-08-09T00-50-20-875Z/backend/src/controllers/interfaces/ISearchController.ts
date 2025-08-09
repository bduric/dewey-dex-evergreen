import { BaseController } from './BaseController';
import { Request, Response, NextFunction } from 'express';

/**
 * Interface for Search Controller
 */
export interface ISearchController extends BaseController {
  /**
   * Process conversational search query
   */
  processConversation(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Get conversation history
   */
  getConversationHistory(req: Request, res: Response, next: NextFunction): Promise<void>;
  
  /**
   * Refine search results based on user feedback
   */
  refineSearch(req: Request, res: Response, next: NextFunction): Promise<void>;
}