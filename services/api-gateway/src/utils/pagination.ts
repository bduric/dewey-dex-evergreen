/**
 * Pagination utility for handling large result sets
 */

import { Request } from 'express';

/**
 * Pagination options
 */
export interface PaginationOptions {
  defaultLimit?: number;
  maxLimit?: number;
}

/**
 * Pagination result
 */
export interface PaginationResult {
  page: number;
  limit: number;
  offset: number;
  totalPages?: number;
  totalItems?: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
}

/**
 * Extract pagination parameters from request
 * @param req Express request
 * @param options Pagination options
 * @returns Pagination parameters
 */
export function getPaginationFromRequest(
  req: Request,
  options: PaginationOptions = {}
): PaginationResult {
  const { defaultLimit = 20, maxLimit = 100 } = options;
  
  // Get page and limit from query parameters
  const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
  let limit = parseInt(req.query.limit as string, 10) || defaultLimit;
  
  // Ensure limit is within bounds
  limit = Math.min(maxLimit, Math.max(1, limit));
  
  // Calculate offset
  const offset = (page - 1) * limit;
  
  return {
    page,
    limit,
    offset
  };
}

/**
 * Create pagination metadata
 * @param pagination Base pagination parameters
 * @param totalItems Total number of items
 * @returns Complete pagination metadata
 */
export function createPaginationMetadata(
  pagination: PaginationResult,
  totalItems: number
): PaginationResult {
  const { page, limit, offset } = pagination;
  
  // Calculate total pages
  const totalPages = Math.ceil(totalItems / limit);
  
  // Determine if there are next/previous pages
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;
  
  return {
    page,
    limit,
    offset,
    totalItems,
    totalPages,
    hasNextPage,
    hasPrevPage
  };
}

/**
 * Generate pagination links
 * @param req Express request
 * @param pagination Pagination metadata
 * @returns Pagination links
 */
export function generatePaginationLinks(
  req: Request,
  pagination: PaginationResult
): Record<string, string | null> {
  const { page, limit, totalPages } = pagination;
  
  // Base URL
  const baseUrl = `${req.protocol}://${req.get('host')}${req.baseUrl}${req.path}`;
  
  // Current query parameters
  const query = { ...req.query };
  
  // Generate links
  const links: Record<string, string | null> = {
    self: createLink(baseUrl, query, page, limit),
    first: createLink(baseUrl, query, 1, limit),
    last: totalPages ? createLink(baseUrl, query, totalPages, limit) : null,
    next: pagination.hasNextPage ? createLink(baseUrl, query, page + 1, limit) : null,
    prev: pagination.hasPrevPage ? createLink(baseUrl, query, page - 1, limit) : null
  };
  
  return links;
}

/**
 * Create a pagination link
 * @param baseUrl Base URL
 * @param query Query parameters
 * @param page Page number
 * @param limit Items per page
 * @returns Pagination link
 */
function createLink(
  baseUrl: string,
  query: Record<string, any>,
  page: number,
  limit: number
): string {
  // Clone query parameters
  const params = { ...query, page: page.toString(), limit: limit.toString() };
  
  // Convert to query string
  const queryString = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  
  return `${baseUrl}?${queryString}`;
}