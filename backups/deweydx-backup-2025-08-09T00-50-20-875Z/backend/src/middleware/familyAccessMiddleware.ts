import { Response, NextFunction } from 'express';
import { ServiceContainer } from '../services/ServiceContainer';
import { ApiError } from '../utils/ApiError';
import { AuthenticatedRequest } from './authMiddleware';

/**
 * Middleware to check if user has permission to access minor account
 * @param req Express request
 * @param res Express response
 * @param next Next function
 */
export const familyAccessMiddleware = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parentUserId = req.user?.id;
    const minorId = req.params.minorId || req.query.minorId as string;
    
    if (!parentUserId) {
      throw new ApiError('UNAUTHORIZED', 'Authentication required', 401);
    }
    
    if (!minorId) {
      throw new ApiError('VALIDATION_ERROR', 'Minor ID is required', 400);
    }
    
    const familyService = ServiceContainer.getInstance().getFamilyService();
    const hasPermission = await familyService.hasMinorAccessPermission(parentUserId, minorId);
    
    if (!hasPermission) {
      throw new ApiError('PERMISSION_DENIED', 'You do not have permission to access this account', 403);
    }
    
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      res.status(error.statusCode).json({
        error: {
          code: error.code,
          message: error.message
        }
      });
    } else {
      res.status(500).json({
        error: {
          code: 'SERVER_ERROR',
          message: 'An unexpected error occurred'
        }
      });
    }
  }
};