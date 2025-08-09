import { Router, Response } from 'express';
import { BaseController as IBaseController } from './interfaces/BaseController';
import { ApiError } from '../utils/ApiError';

/**
 * Abstract base controller class that all controllers should extend
 * Provides common functionality for controllers
 */
export abstract class BaseController implements IBaseController {
  protected router: Router;
  
  constructor() {
    this.router = Router();
    this.initializeRoutes();
  }
  
  /**
   * Initialize controller routes
   * This method should be implemented by all controllers
   */
  protected abstract initializeRoutes(): void;
  
  /**
   * Get the router for this controller
   */
  public getRouter(): Router {
    return this.router;
  }
  
  /**
   * Wrap async route handlers to catch errors
   * @param fn Async route handler function
   */
  protected asyncHandler(fn: Function) {
    return (req: any, res: any, next: any) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }
  
  /**
   * Send a success response
   * @param res Express response
   * @param data Response data
   * @param statusCode HTTP status code (default: 200)
   */
  protected sendSuccess(res: Response, data: any, statusCode: number = 200): void {
    res.status(statusCode).json({
      success: true,
      data,
      timestamp: new Date().toISOString()
    });
  }
  
  /**
   * Send an error response
   * @param res Express response
   * @param error Error object
   */
  protected sendError(res: Response, error: any): void {
    const statusCode = error instanceof ApiError ? error.statusCode || 500 : 500;
    const errorCode = error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
    const message = error instanceof Error ? error.message : 'An unexpected error occurred';
    
    res.status(statusCode).json({
      success: false,
      error: {
        code: errorCode,
        message,
        details: error instanceof ApiError ? error.details : undefined
      },
      timestamp: new Date().toISOString()
    });
  }
}