import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to extract cityId from request
 * Supports multiple detection methods:
 * 1. X-City-ID header (priority)
 * 2. cityId query parameter  
 * 3. cityId in request body
 * 4. Default fallback: 'default'
 */
export const extractCityId = (req: Request, res: Response, next: NextFunction) => {
  // Priority order for city detection
  const cityId = 
    req.headers['x-city-id'] as string ||
    req.query.cityId as string ||
    req.body?.cityId ||
    'default'; // Fallback to default city
  
  // Attach cityId to request for use in routes and controllers
  (req as any).cityId = cityId;
  
  // Optional: Log city detection for debugging
  if (process.env.NODE_ENV === 'development') {
    console.log(`🏢 City detected: ${cityId} for ${req.method} ${req.path}`);
  }
  
  next();
};

/**
 * Type declaration to extend Express Request with cityId
 */
declare global {
  namespace Express {
    interface Request {
      cityId?: string;
    }
  }
}

export default extractCityId;