import { Request, Response, NextFunction } from 'express';
import { createClient } from 'redis';
import { config } from '../config';

// Redis client
let redisClient: ReturnType<typeof createClient> | null = null;

/**
 * Initialize Redis client
 */
export const initializeRedisClient = async () => {
  try {
    redisClient = createClient({
      url: config.redis.url
    });
    
    redisClient.on('error', (err) => {
      // Silently handle Redis errors - don't spam logs
      redisClient = null;
    });
    
    await redisClient.connect();
    console.log('Redis client connected for caching');
    
    return redisClient;
  } catch (error) {
    // Silently fail if Redis is not available
    redisClient = null;
    return null;
  }
};

/**
 * Middleware to cache API responses
 * @param ttl Time to live in seconds
 */
export const cacheResponse = (ttl: number = 300) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Skip caching if Redis is not available
    if (!redisClient || !redisClient.isReady) {
      return next();
    }
    
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }
    
    // Create cache key from request path and query parameters
    const cacheKey = `cache:${req.originalUrl}`;
    
    try {
      // Check if response is cached
      const cachedResponse = await redisClient.get(cacheKey);
      
      if (cachedResponse) {
        // Return cached response
        const parsedResponse = JSON.parse(cachedResponse);
        return res.status(200).json(parsedResponse);
      }
      
      // Store original send function
      const originalSend = res.send;
      
      // Override send function to cache response
      res.send = function(body: any): Response {
        // Only cache successful responses
        if (res.statusCode >= 200 && res.statusCode < 300) {
          // Store response in cache
          redisClient?.setEx(cacheKey, ttl, typeof body === 'string' ? body : JSON.stringify(body))
            .catch(err => {
              // Silently fail if Redis is not available
            });
        }
        
        // Call original send function
        return originalSend.call(this, body);
      };
      
      next();
    } catch (error) {
      // Silently fail if Redis is not available
      next();
    }
  };
};