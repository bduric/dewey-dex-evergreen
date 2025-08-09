import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { authMiddleware, adultOnlyMiddleware, parentGuardianMiddleware } from '../../middleware/authMiddleware';
import { ApiError } from '../../utils/ApiError';
import { config } from '../../config';
import { ServiceContainer } from '../../services/ServiceContainer';

// Mock ServiceContainer
jest.mock('../../services/ServiceContainer', () => {
  return {
    ServiceContainer: {
      getInstance: jest.fn().mockReturnValue({
        getAuthService: jest.fn().mockReturnValue({
          isTokenBlacklisted: jest.fn().mockReturnValue(false)
        })
      })
    }
  };
});

describe('Auth Middleware Tests', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: jest.Mock;
  
  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis()
    };
    nextFunction = jest.fn();
  });
  
  describe('authMiddleware', () => {
    it('should call next() with valid token', () => {
      // Create a valid token
      const validToken = jwt.sign(
        { id: 'user_123', email: 'test@example.com', isMinor: false },
        config.auth.jwtSecret
      );
      
      // Set up the request with the token
      mockRequest.headers = {
        authorization: `Bearer ${validToken}`
      };
      
      // Call the middleware
      authMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called without error
      expect(nextFunction).toHaveBeenCalledWith();
      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.token).toBe(validToken);
    });
    
    it('should call next() with ApiError when no token is provided', () => {
      // Set up the request with no authorization header
      mockRequest.headers = {};
      
      // Call the middleware
      authMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('UNAUTHORIZED');
      expect(error.statusCode).toBe(401);
    });
    
    it('should call next() with ApiError when token format is invalid', () => {
      // Set up the request with invalid token format
      mockRequest.headers = {
        authorization: 'Bearer invalid-token'
      };
      
      // Call the middleware
      authMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('INVALID_TOKEN');
      expect(error.statusCode).toBe(401);
    });
    
    it('should call next() with ApiError when token is expired', () => {
      // Create an expired token
      const expiredToken = jwt.sign(
        { id: 'user_123', email: 'test@example.com', isMinor: false },
        config.auth.jwtSecret,
        { expiresIn: '-1h' } // Expired 1 hour ago
      );
      
      // Set up the request with the expired token
      mockRequest.headers = {
        authorization: `Bearer ${expiredToken}`
      };
      
      // Call the middleware
      authMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('TOKEN_EXPIRED');
      expect(error.statusCode).toBe(401);
    });
    
    it('should call next() with ApiError when token is blacklisted', () => {
      // Create a valid token
      const validToken = jwt.sign(
        { id: 'user_123', email: 'test@example.com', isMinor: false },
        config.auth.jwtSecret
      );
      
      // Set up the request with the token
      mockRequest.headers = {
        authorization: `Bearer ${validToken}`
      };
      
      // Mock the isTokenBlacklisted method to return true
      const mockAuthService = ServiceContainer.getInstance().getAuthService();
      (mockAuthService.isTokenBlacklisted as jest.Mock).mockReturnValueOnce(true);
      
      // Call the middleware
      authMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('TOKEN_REVOKED');
      expect(error.statusCode).toBe(401);
    });
    
    it('should call next() with ApiError when token payload is invalid', () => {
      // Create a token with missing required fields
      const invalidToken = jwt.sign(
        { someField: 'value' }, // Missing id and email
        config.auth.jwtSecret
      );
      
      // Set up the request with the invalid token
      mockRequest.headers = {
        authorization: `Bearer ${invalidToken}`
      };
      
      // Call the middleware
      authMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('INVALID_TOKEN');
      expect(error.statusCode).toBe(401);
    });
  });
  
  describe('adultOnlyMiddleware', () => {
    it('should call next() when user is an adult', () => {
      // Set up the request with adult user
      mockRequest.user = {
        id: 'user_123',
        email: 'test@example.com',
        isMinor: false
      };
      
      // Call the middleware
      adultOnlyMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called without error
      expect(nextFunction).toHaveBeenCalledWith();
    });
    
    it('should call next() with ApiError when user is a minor', () => {
      // Set up the request with minor user
      mockRequest.user = {
        id: 'user_123',
        email: 'test@example.com',
        isMinor: true
      };
      
      // Call the middleware
      adultOnlyMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('FORBIDDEN');
      expect(error.statusCode).toBe(403);
    });
    
    it('should call next() with ApiError when user is not authenticated', () => {
      // Set up the request with no user
      mockRequest.user = undefined;
      
      // Call the middleware
      adultOnlyMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('UNAUTHORIZED');
      expect(error.statusCode).toBe(401);
    });
  });
  
  describe('parentGuardianMiddleware', () => {
    it('should call next() when user is an adult', () => {
      // Set up the request with adult user
      mockRequest.user = {
        id: 'user_123',
        email: 'test@example.com',
        isMinor: false
      };
      
      // Call the middleware
      parentGuardianMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called without error
      expect(nextFunction).toHaveBeenCalledWith();
    });
    
    it('should call next() with ApiError when user is a minor', () => {
      // Set up the request with minor user
      mockRequest.user = {
        id: 'user_123',
        email: 'test@example.com',
        isMinor: true
      };
      
      // Call the middleware
      parentGuardianMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('FORBIDDEN');
      expect(error.statusCode).toBe(403);
    });
    
    it('should call next() with ApiError when user is not authenticated', () => {
      // Set up the request with no user
      mockRequest.user = undefined;
      
      // Call the middleware
      parentGuardianMiddleware(mockRequest as Request, mockResponse as Response, nextFunction);
      
      // Check that next was called with an error
      expect(nextFunction).toHaveBeenCalledWith(expect.any(ApiError));
      const error = nextFunction.mock.calls[0][0] as ApiError;
      expect(error.code).toBe('UNAUTHORIZED');
      expect(error.statusCode).toBe(401);
    });
  });
});