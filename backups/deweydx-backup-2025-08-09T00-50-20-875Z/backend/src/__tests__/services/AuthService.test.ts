import { AuthService } from '../../services/AuthService';
import { IlsService } from '../../services/IlsService';
import { ServiceContainer } from '../../services/ServiceContainer';
import { ApiError } from '../../utils/ApiError';
import jwt from 'jsonwebtoken';
import { config } from '../../config';

describe('AuthService', () => {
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
  });
  
  describe('register', () => {
    it('should register a new user successfully', async () => {
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'test@example.com',
        password: 'Password1!',
        name: 'Test User'
      };
      
      const result = await authService.register(userData);
      
      expect(result.user).toBeDefined();
      expect(result.token).toBeDefined();
      expect(result.user.email).toBe('test@example.com');
      expect(result.user.name).toBe('Test User');
      expect(result.user.libraryCardId).toBe('ABC-123456');
      expect(result.user.hashedPassword).not.toBe('Password1!'); // Password should be hashed
    });
    
    it('should reject registration with invalid library card', async () => {
      const userData = {
        libraryCardId: 'INVALID-CARD',
        email: 'test@example.com',
        password: 'Password1!',
        name: 'Test User'
      };
      
      await expect(authService.register(userData)).rejects.toThrow(ApiError);
      await expect(authService.register(userData)).rejects.toMatchObject({
        code: 'INVALID_LIBRARY_CARD',
        statusCode: 400
      });
    });
    
    it('should reject duplicate registration', async () => {
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'duplicate@example.com',
        password: 'Password1!',
        name: 'Test User'
      };
      
      // First registration should succeed
      await authService.register(userData);
      
      // Second registration with same email should fail
      await expect(authService.register(userData)).rejects.toThrow(ApiError);
      await expect(authService.register(userData)).rejects.toMatchObject({
        code: 'USER_EXISTS',
        statusCode: 409
      });
    });
  });
  
  describe('login', () => {
    it('should login a registered user successfully', async () => {
      // Register a user first
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'login@example.com',
        password: 'Password1!',
        name: 'Login User'
      };
      
      await authService.register(userData);
      
      // Now try to login
      const result = await authService.login('login@example.com', 'Password1!');
      
      expect(result.user).toBeDefined();
      expect(result.token).toBeDefined();
      expect(result.user.email).toBe('login@example.com');
    });
    
    it('should reject login with invalid email', async () => {
      await expect(authService.login('nonexistent@example.com', 'Password1!')).rejects.toThrow(ApiError);
      await expect(authService.login('nonexistent@example.com', 'Password1!')).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
        statusCode: 401
      });
    });
    
    it('should reject login with invalid password', async () => {
      // Register a user first
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'password@example.com',
        password: 'Password1!',
        name: 'Password User'
      };
      
      await authService.register(userData);
      
      // Try to login with wrong password
      await expect(authService.login('password@example.com', 'WrongPassword1!')).rejects.toThrow(ApiError);
      await expect(authService.login('password@example.com', 'WrongPassword1!')).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
        statusCode: 401
      });
    });
  });
  
  describe('generateToken', () => {
    it('should generate a valid JWT token', () => {
      const user = {
        id: 'user_123',
        libraryCardId: 'ABC-123456',
        email: 'token@example.com',
        name: 'Token User',
        hashedPassword: 'hashed_password',
        interests: [],
        isMinor: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const token = authService.generateToken(user);
      
      // Verify the token
      const decoded = jwt.verify(token, config.auth.jwtSecret) as any;
      
      expect(decoded).toBeDefined();
      expect(decoded.id).toBe('user_123');
      expect(decoded.email).toBe('token@example.com');
      expect(decoded.libraryCardId).toBe('ABC-123456');
      expect(decoded.isMinor).toBe(false);
    });
  });
  
  describe('hashPassword and verifyPassword', () => {
    it('should hash a password and verify it correctly', async () => {
      const password = 'Password1!';
      
      const hashedPassword = await authService.hashPassword(password);
      
      expect(hashedPassword).not.toBe(password);
      
      const isValid = await authService.verifyPassword(password, hashedPassword);
      expect(isValid).toBe(true);
      
      const isInvalid = await authService.verifyPassword('WrongPassword1!', hashedPassword);
      expect(isInvalid).toBe(false);
    });
  });
  
  describe('initiatePasswordReset', () => {
    it('should initiate password reset for existing email', async () => {
      // Register a user first
      const userData = {
        libraryCardId: 'ABC-123456',
        email: 'reset@example.com',
        password: 'Password1!',
        name: 'Reset User'
      };
      
      await authService.register(userData);
      
      // Request password reset
      const result = await authService.initiatePasswordReset('reset@example.com');
      expect(result).toBe(true);
    });
    
    it('should return success for non-existent email (security)', async () => {
      const result = await authService.initiatePasswordReset('nonexistent@example.com');
      expect(result).toBe(true);
    });
  });
  
  describe('completePasswordReset', () => {
    it('should complete password reset with valid token', async () => {
      const result = await authService.completePasswordReset('valid_token', 'NewPassword1!');
      expect(result).toBe(true);
    });
  });
});