import { Response } from 'express';
import { ServiceContainer } from '../services/ServiceContainer';
import { ApiError } from '../utils/ApiError';
import { BaseController } from './BaseController';
import { authenticate, AuthenticatedRequest } from '../middleware/authMiddleware';

/**
 * Family Controller
 * Handles family account management endpoints
 */
export class FamilyController extends BaseController {
  /**
   * Initialize controller routes
   */
  protected initializeRoutes(): void {
    // Link minor account
    this.router.post('/link', authenticate, this.asyncHandler(this.linkMinorAccount.bind(this)));
    
    // Get linked accounts
    this.router.get('/accounts', authenticate, this.asyncHandler(this.getLinkedAccounts.bind(this)));
    
    // Get family activity
    this.router.get('/activity', authenticate, this.asyncHandler(this.getFamilyActivity.bind(this)));
    
    // Unlink minor account
    this.router.delete('/unlink/:minorId', authenticate, this.asyncHandler(this.unlinkMinorAccount.bind(this)));
  }
  /**
   * Link minor account to parent account
   * @param req Express request
   * @param res Express response
   */
  async linkMinorAccount(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { minorLibraryCardId } = req.body;
      const parentUserId = req.user?.id;
      
      if (!parentUserId) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      if (!minorLibraryCardId) {
        throw new ApiError('VALIDATION_ERROR', 'Minor library card ID is required', 400);
      }
      
      const familyService = ServiceContainer.getInstance().getFamilyService();
      const result = await familyService.linkMinorAccount(parentUserId, minorLibraryCardId);
      
      this.sendSuccess(res, result);
    } catch (error) {
      this.sendError(res, error);
    }
  }
  
  /**
   * Get linked family accounts
   * @param req Express request
   * @param res Express response
   */
  async getLinkedAccounts(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const parentUserId = req.user?.id;
      
      if (!parentUserId) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const familyService = ServiceContainer.getInstance().getFamilyService();
      const accounts = await familyService.getLinkedAccounts(parentUserId);
      
      this.sendSuccess(res, accounts);
    } catch (error) {
      this.sendError(res, error);
    }
  }
  
  /**
   * Get family borrowing activity
   * @param req Express request
   * @param res Express response
   */
  async getFamilyActivity(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const parentUserId = req.user?.id;
      
      if (!parentUserId) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      const familyService = ServiceContainer.getInstance().getFamilyService();
      const activity = await familyService.getFamilyActivity(parentUserId);
      
      this.sendSuccess(res, activity);
    } catch (error) {
      this.sendError(res, error);
    }
  }
  
  /**
   * Unlink minor account
   * @param req Express request
   * @param res Express response
   */
  async unlinkMinorAccount(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { minorId } = req.params;
      const parentUserId = req.user?.id;
      
      if (!parentUserId) {
        throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
      }
      
      if (!minorId) {
        throw new ApiError('VALIDATION_ERROR', 'Minor ID is required', 400);
      }
      
      const familyService = ServiceContainer.getInstance().getFamilyService();
      const result = await familyService.unlinkMinorAccount(parentUserId, minorId);
      
      this.sendSuccess(res, { success: result });
    } catch (error) {
      this.sendError(res, error);
    }
  }
}