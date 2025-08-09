import { Request, Response, NextFunction } from 'express';

/**
 * Extended request interface with authenticated user information
 */
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    isMinor?: boolean;
    parentUserId?: string;
    roles?: string[];
  };
  token?: string;
}

// Export authenticate as an alias for authMiddleware for backward compatibility
export const authenticate = authMiddleware;

/**
 * Authentication middleware
 * Verifies JWT token and adds user information to request
 * @param req Express request
 * @param res Express response
 * @param next Next function
 */
export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  console.log('AuthMiddleware: Processing request to:', req.path);
  const authHeader = req.headers.authorization;
  console.log('AuthMiddleware: Authorization header:', authHeader ? 'Present' : 'Missing');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.log('AuthMiddleware: No valid authorization header');
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  
  try {
    // Extract token
    const token = authHeader.split(' ')[1];
    (req as AuthenticatedRequest).token = token;
    
    // Check if test auth is enabled
    if (process.env.USE_TEST_AUTH === 'true' && token.startsWith('test-token-')) {
      // Test users for development
      const testUsers = [
        {
          id: 'user-1',
          email: 'test@example.com',
          name: 'Test User',
          isMinor: false,
          roles: ['USER']
        },
        {
          id: 'user-2',
          email: 'minor@example.com',
          name: 'Minor User',
          isMinor: true,
          parentUserId: 'user-1',
          roles: ['USER', 'MINOR']
        }
      ];
      
      const userId = token.replace('test-token-', '');
      const user = testUsers.find(u => u.id === userId);
      
      if (!user) {
        res.status(401).json({ error: 'Invalid test token' });
        return;
      }
      
      (req as AuthenticatedRequest).user = user;
      next();
      return;
    }
    
    // For production, verify JWT token and check if it's blacklisted
    const jwt = require('jsonwebtoken');
    const { ServiceContainer } = require('../services/ServiceContainer');
    
    try {
      // Verify JWT token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as any;
      
      // Check if token is blacklisted
      const authService = ServiceContainer.getInstance().getAuthService();
      const isBlacklisted = await authService.isTokenBlacklisted(token);
      
      if (isBlacklisted) {
        res.status(401).json({ error: 'Token has been revoked' });
        return;
      }
      
      // Get user from database
      console.log('AuthMiddleware: Looking for user with ID:', decoded.id);
      const user = await authService.getUserById(decoded.id);
      
      if (!user) {
        console.log('AuthMiddleware: User not found in database');
        res.status(401).json({ error: 'User not found' });
        return;
      }
      
      console.log('AuthMiddleware: User found:', user.email);
      
      // Add user to request (remove sensitive data)
      const { hashedPassword, ...userWithoutPassword } = user;
      (req as AuthenticatedRequest).user = {
        id: user.id,
        email: user.email,
        name: user.name,
        isMinor: user.isMinor,
        parentUserId: user.parentUserId,
        roles: ['USER']
      };
      
      next();
    } catch (jwtError) {
      res.status(401).json({ error: 'Invalid authentication token' });
      return;
    }
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Authentication failed' });
  }
}