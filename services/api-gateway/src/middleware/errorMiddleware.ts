import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';

/**
 * Global error handling middleware
 */
export const errorMiddleware = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  console.error('Error:', err);
  
  // Handle ApiError instances
  if (err instanceof ApiError) {
    res.status(err.statusCode).json(err.toJSON());
    return;
  }
  
  // Handle other errors
  const apiError = new ApiError(
    'INTERNAL_SERVER_ERROR',
    err.message || 'An unexpected error occurred',
    500
  );
  
  res.status(500).json(apiError.toJSON());
};