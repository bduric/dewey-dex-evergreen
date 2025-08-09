/**
 * Performance monitoring middleware for API endpoints
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/**
 * Performance metrics for API requests
 */
interface PerformanceMetrics {
  requestId: string;
  method: string;
  path: string;
  statusCode: number;
  responseTime: number;
  contentLength?: number;
  userAgent?: string;
  ip?: string;
}

/**
 * Slow request threshold in milliseconds
 */
const SLOW_REQUEST_THRESHOLD = 500;

/**
 * Generate a unique request ID
 * @returns Unique request ID
 */
function generateRequestId(): string {
  return `req-${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Performance monitoring middleware
 */
export function performanceMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Generate a unique request ID
    const requestId = generateRequestId();
    req.headers['x-request-id'] = requestId;
    
    // Record start time
    const startTime = process.hrtime();
    
    // Store original end function
    const originalEnd = res.end;
    
    // Override end function to calculate response time
    res.end = function(this: Response, ...args: any[]) {
      // Calculate response time
      const diff = process.hrtime(startTime);
      const responseTime = (diff[0] * 1e3 + diff[1] / 1e6).toFixed(2);
      
      // Add response time header only if not skipped and headers not sent
      if (!res.locals.skipPerformanceMiddleware && !this.headersSent) {
        this.setHeader('X-Response-Time', `${responseTime}ms`);
      }
      
      // Collect metrics
      const metrics: PerformanceMetrics = {
        requestId,
        method: req.method,
        path: req.path,
        statusCode: this.statusCode,
        responseTime: parseFloat(responseTime),
        contentLength: this.getHeader('content-length') ? 
          parseInt(this.getHeader('content-length') as string, 10) : undefined,
        userAgent: req.headers['user-agent'],
        ip: req.ip
      };
      
      // Log slow requests
      if (metrics.responseTime > SLOW_REQUEST_THRESHOLD) {
        logger.warn('Slow API request detected', { 
          ...metrics,
          query: req.query,
          params: req.params
        });
      }
      
      // Log metrics for all requests
      logger.info('API request completed', metrics);
      
      // Call original end function
      return (originalEnd as any).apply(this, args);
    } as any;
    
    next();
  };
}

/**
 * Track database query performance
 * @param queryName Name of the query
 * @param callback Function that executes the query
 * @returns Query result
 */
export async function trackQueryPerformance<T>(
  queryName: string,
  callback: () => Promise<T>
): Promise<T> {
  const startTime = process.hrtime();
  
  try {
    // Execute the query
    const result = await callback();
    
    // Calculate execution time
    const diff = process.hrtime(startTime);
    const executionTime = (diff[0] * 1e3 + diff[1] / 1e6).toFixed(2);
    
    // Log slow queries
    if (parseFloat(executionTime) > 100) {
      logger.warn('Slow database query detected', {
        queryName,
        executionTime: `${executionTime}ms`
      });
    }
    
    return result;
  } catch (error) {
    // Calculate execution time even for failed queries
    const diff = process.hrtime(startTime);
    const executionTime = (diff[0] * 1e3 + diff[1] / 1e6).toFixed(2);
    
    // Log error with execution time
    logger.error('Database query error', {
      queryName,
      executionTime: `${executionTime}ms`,
      error
    });
    
    throw error;
  }
}