import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { ApiError } from '../utils/ApiError';

/**
 * Create a rate limiter middleware
 * @param windowMs Time window in milliseconds
 * @param max Maximum number of requests in the time window
 * @param message Custom error message
 */
export const createRateLimiter = (windowMs: number, max: number, message?: string) => {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response, next: NextFunction) => {
      next(new ApiError(
        'RATE_LIMIT_EXCEEDED',
        message || 'Too many requests, please try again later',
        429
      ));
    }
  });
};

/**
 * Default API rate limiter (1000 requests per minute for development)
 * Increased to handle multiple simultaneous requests on page load
 */
export const apiRateLimiter = createRateLimiter(
  60 * 1000, // 1 minute
  process.env.NODE_ENV === 'production' ? 200 : 1000, // Much higher limit for development
  'API rate limit exceeded, please try again later'
);

/**
 * Authentication rate limiter (10 requests per minute)
 * More restrictive to prevent brute force attacks
 */
export const authRateLimiter = createRateLimiter(
  60 * 1000, // 1 minute
  10,
  'Too many authentication attempts, please try again later'
);

/**
 * Search rate limiter (30 requests per minute)
 * Moderate limit for search operations
 */
export const searchRateLimiter = createRateLimiter(
  60 * 1000, // 1 minute
  30,
  'Search rate limit exceeded, please try again later'
);

/**
 * Image proxy rate limiter (1000 requests per minute)
 * Higher limit for image proxy requests since they're cached
 */
export const imageProxyRateLimiter = createRateLimiter(
  60 * 1000, // 1 minute
  1000,
  'Image proxy rate limit exceeded, please try again later'
);