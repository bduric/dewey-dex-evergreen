import { Request, Response, NextFunction } from 'express';
import { ErrorResponse } from '@shared/types/api';
import { ApiError } from '../utils/ApiError';
import { v4 as uuidv4 } from 'uuid';

export const errorHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const isApiError = (err as ApiError).statusCode !== undefined;
  
  const status = isApiError ? (err as ApiError).statusCode : 500;
  const code = isApiError ? (err as ApiError).code : 'INTERNAL_SERVER_ERROR';
  const message = err.message || 'An unexpected error occurred';
  const details = isApiError ? (err as ApiError).details : undefined;
  
  const errorResponse: ErrorResponse = {
    error: {
      code,
      message,
      details
    },
    timestamp: new Date().toISOString(),
    requestId: uuidv4()
  };
  
  console.error(`[Error] ${errorResponse.requestId}: ${status} - ${code} - ${message}`);
  
  res.status(status).json(errorResponse);
};