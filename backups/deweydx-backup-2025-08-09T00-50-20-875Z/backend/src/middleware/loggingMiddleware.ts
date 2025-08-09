import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

/**
 * Middleware to log incoming requests
 */
export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  // Generate request ID
  const requestId = uuidv4();
  req.headers['x-request-id'] = requestId;
  
  // Log request details
  const start = Date.now();
  const { method, originalUrl, ip } = req;
  
  console.log(`[${new Date().toISOString()}] ${requestId} ${method} ${originalUrl} - Started - ${ip}`);
  
  // Log response details when finished
  res.on('finish', () => {
    const duration = Date.now() - start;
    const { statusCode } = res;
    
    console.log(
      `[${new Date().toISOString()}] ${requestId} ${method} ${originalUrl} - Completed ${statusCode} - ${duration}ms`
    );
  });
  
  next();
};