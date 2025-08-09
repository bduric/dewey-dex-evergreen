import { Request, Response } from 'express';
import { AuthController } from '../../controllers/AuthController';
import { ServiceContainer } from '../../services/ServiceContainer';
import { AuthService } from '../../services/AuthService';
import { IlsService } from '../../services/IlsService';
import { User } from '../../models/User';

// Mock Express request and response
const mockRequest = () => {
  const req: Partial<Request> = {
    body: {},
    headers: {},
    user: undefined
  };
  return req as Request;
};

const mockResponse = () => {
  const res: Partial<Response> = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis()
  };
  return res as Response;
};

// Mock next function
const mockNext = jest.fn();

describe('AuthController', () => {
  let authService: AuthService;
  let ilsService: IlsService;
  
  beforeAll(() => {
    // Set up service container with mocked services
    const serviceContainer = ServiceContainer.getInstance();
    authService = new AuthService();
    ilsService = new IlsService();
    
    serviceContainer.registerService('authService', authService);
    serviceContainer.registerService('ilsService', ilsService);
    
    // Add valid library card for testing
    ilsService.addValidLibraryCard('ABC-123456');
  });
  
  beforeEach(() => {
    // Clear users before each test
    authService.clearUsers();
    jest.clearAllMocks();
  });
  
  describe('register', () => {
    it('should register a new user successfully', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      req.body = {
        libraryCardId: 'ABC-123456',
        email: 'test@example.com',
        password: 'Password1!',
        name: 'Test User'
      };
      
      await AuthController.register(req, res, mockNext);
      
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalled();
      
      const responseData = (res.json as jest.Mock).mock.calls[0][0];
      expect(responseData.data.user).toBeDefined();
      expect(responseData.data.token).toBeDefined();
      expect(responseData.data.user.email).toBe('test@example.com');
      expect(responseData.data.user.name).toBe('Test User');
      expect(responseData.data.user.libraryCardId).toBe('ABC-123456');
      expect(responseData.data.user.hashedPassword).toBeUndefined();
    });
    
    it('should reject registration with invalid library card', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      req.body = {
        libraryCardId: 'INVALID-CARD',
        email: 'test@example.com',
        password: 'Password1!',
        name: 'Test User'
      };
      
      await AuthController.register(req, res, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      const error = mockNext.mock.calls[0][0];
      expect(error.code).toBe('INVALID_LIBRARY_CARD');
      expect(error.statusCode).toBe(400);
    });
    
    it('should reject duplicate registration', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      // First registration
      req.body = {
        libraryCardId: 'ABC-123456',
        email: 'duplicate@example.com',
        password: 'Password1!',
        name: 'Test User'
      };
      
      await AuthController.register(req, res, mockNext);
      
      // Reset mocks
      jest.clearAllMocks();
      
      // Second registration with same email
      await AuthController.register(req, res, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      const error = mockNext.mock.calls[0][0];
      expect(error.code).toBe('USER_EXISTS');
      expect(error.statusCode).toBe(409);
    });
  });
  
  describe('login', () => {
    it('should login a registered user successfully', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      // Register a user first
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'login@example.com',
        password: 'Password1!',
        name: 'Login User'
      };
      
      await authService.register(userData);
      
      // Now try to login
      req.body = {
        email: 'login@example.com',
        password: 'Password1!'
      };
      
      await AuthController.login(req, res, mockNext);
      
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalled();
      
      const responseData = (res.json as jest.Mock).mock.calls[0][0];
      expect(responseData.data.user).toBeDefined();
      expect(responseData.data.token).toBeDefined();
      expect(responseData.data.user.email).toBe('login@example.com');
      expect(responseData.data.user.hashedPassword).toBeUndefined();
    });
    
    it('should reject login with invalid email', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      req.body = {
        email: 'nonexistent@example.com',
        password: 'Password1!'
      };
      
      await AuthController.login(req, res, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      const error = mockNext.mock.calls[0][0];
      expect(error.code).toBe('INVALID_CREDENTIALS');
      expect(error.statusCode).toBe(401);
    });
    
    it('should reject login with invalid password', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      // Register a user first
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'password@example.com',
        password: 'Password1!',
        name: 'Password User'
      };
      
      await authService.register(userData);
      
      // Try to login with wrong password
      req.body = {
        email: 'password@example.com',
        password: 'WrongPassword1!'
      };
      
      await AuthController.login(req, res, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      const error = mockNext.mock.calls[0][0];
      expect(error.code).toBe('INVALID_CREDENTIALS');
      expect(error.statusCode).toBe(401);
    });
  });
  
  describe('verifyToken', () => {
    it('should verify a valid token', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      // Create a user and generate a token
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'token@example.com',
        password: 'Password1!',
        name: 'Token User'
      };
      
      const { user } = await authService.register(userData);
      
      // Set the user in the request (normally done by authMiddleware)
      req.user = {
        id: (user as any).id,
        email: user.email,
        libraryCardId: user.libraryCardId,
        isMinor: user.isMinor
      };
      
      await AuthController.verifyToken(req, res, mockNext);
      
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalled();
      
      const responseData = (res.json as jest.Mock).mock.calls[0][0];
      expect(responseData.data.valid).toBe(true);
      expect(responseData.data.user).toEqual(req.user);
    });
  });
  
  describe('initiatePasswordReset', () => {
    it('should initiate password reset for existing email', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      // Register a user first
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'reset@example.com',
        password: 'Password1!',
        name: 'Reset User'
      };
      
      await authService.register(userData);
      
      // Request password reset
      req.body = {
        email: 'reset@example.com'
      };
      
      await AuthController.initiatePasswordReset(req, res, mockNext);
      
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalled();
    });
    
    it('should return success for non-existent email (security)', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      req.body = {
        email: 'nonexistent@example.com'
      };
      
      await AuthController.initiatePasswordReset(req, res, mockNext);
      
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalled();
    });
    
    it('should reject request without email', async () => {
      const req = mockRequest();
      const res = mockResponse();
      
      req.body = {};
      
      await AuthController.initiatePasswordReset(req, res, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      const error = mockNext.mock.calls[0][0];
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.statusCode).toBe(400);
    });
  });
});