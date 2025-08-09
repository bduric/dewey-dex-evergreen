import { Response } from 'express';
import { ApiResponse } from '@shared/types/api';

/**
 * Send a successful API response
 * @param res Express response object
 * @param data Response data
 * @param status HTTP status code
 */
export const sendSuccessResponse = <T>(
  res: Response,
  data: T,
  status: number = 200
): void => {
  const response: ApiResponse<T> = {
    data,
    timestamp: new Date().toISOString(),
    success: true
  };
  
  res.status(status).json(response);
};

/**
 * Parse pagination parameters from request query
 * @param query Request query object
 * @param defaultLimit Default limit
 * @param maxLimit Maximum allowed limit
 */
export const parsePaginationParams = (
  query: any,
  defaultLimit: number = 20,
  maxLimit: number = 100
): { page: number; limit: number; skip: number } => {
  const page = Math.max(1, parseInt(query.page as string) || 1);
  let limit = parseInt(query.limit as string) || defaultLimit;
  
  // Ensure limit doesn't exceed maximum
  limit = Math.min(limit, maxLimit);
  
  // Calculate skip for pagination
  const skip = (page - 1) * limit;
  
  return { page, limit, skip };
};

/**
 * Parse sort parameters from request query
 * @param query Request query object
 * @param defaultField Default sort field
 * @param defaultOrder Default sort order
 * @param allowedFields Allowed sort fields
 */
export const parseSortParams = (
  query: any,
  defaultField: string = 'createdAt',
  defaultOrder: 'asc' | 'desc' = 'desc',
  allowedFields: string[] = []
): { field: string; order: 'asc' | 'desc' } => {
  let field = (query.sortBy as string) || defaultField;
  let order = ((query.order as string)?.toLowerCase() === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc';
  
  // Ensure field is allowed
  if (allowedFields.length > 0 && !allowedFields.includes(field)) {
    field = defaultField;
  }
  
  return { field, order };
};