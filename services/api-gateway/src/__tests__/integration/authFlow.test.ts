import request from 'supertest';
import { app } from '../../app';
import { ServiceContainer } from '../../services/ServiceContainer';
import { AuthService } from '../../services/authService';
import { IlsService } from '../../services/ilsService';

// Mock ILS service for testing
jest.mock('../../services/ilsService', () => {
  return {
    IlsService: jest.fn().mockImplementation(() => {
      return {
        initialize: jest.fn().mockResolvedValue(undefined),
        shutdown: jest.fn().mockResolvedValue(undefined),
        validateLibraryCard: jest.fn().mockResolvedValue(true),
      };
    }),
  };
});

describe('Authentication Flow Integration Tests', () => {
  let authService: AuthService;
  
  beforeAll(async () => {
    // Initialize services
    await ServiceContainer.getInstance().initialize();
    authService = ServiceContainer.getInstance().getAuthService() as AuthService;
  });
  
  afterAll(async () => {
    // Shutdown services
    await ServiceContainer.getInstance().shutdown();
  });
  
  beforeEach(() => {
    // Clear users and tokens before each test
    authService.clearUsers();
    authService.clearBlacklistedTokens();
    authService.clearPasswordResetTokens();
  });
  
  describe('Registration and Login Flow', () => {
    const testUser = {
      libraryCardId: 'ABC-123456',
      email: 'test@example.com',
      password: 'Password1!',
      name: 'Test User'
    };
    
    it('should register a new user, login, and verify token', async () => {
      // Step 1: Register a new user
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);
      
      expect(registerResponse.body.data).toHaveProperty('token');
      expect(registerResponse.body.data.user).toHaveProperty('email', testUser.email);
      expect(registerResponse.body.data.user).not.toHaveProperty('hashedPassword');
      
      const registerToken = registerResponse.body.data.token;
      
      // Step 2: Verify the token
      const verifyResponse = await request(app)
        .get('/api/auth/verify-token')
        .set('Authorization', `Bearer ${registerToken}`)
        .expect(200);
      
      expect(verifyResponse.body.data.valid).toBe(true);
      
      // Step 3: Login with the registered user
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password
        })
        .expect(200);
      
      expect(loginResponse.body.data).toHaveProperty('token');
      expect(loginResponse.body.data.user).toHaveProperty('email', testUser.email);
      
      const loginToken = loginResponse.body.data.token;
      
      // Step 4: Verify the login token
      await request(app)
        .get('/api/auth/verify-token')
        .set('Authorization', `Bearer ${loginToken}`)
        .expect(200);
    });
    
    it('should reject login with invalid credentials', async () => {
      // Register a user first
      await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);
      
      // Try to login with wrong password
      await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword1!'
        })
        .expect(401);
      
      // Try to login with non-existent email
      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: testUser.password
        })
        .expect(401);
    });
  });
  
  describe('Logout Flow', () => {
    const testUser = {
      libraryCardId: 'ABC-123456',
      email: 'logout@example.com',
      password: 'Password1!',
      name: 'Logout Test'
    };
    
    it('should logout a user and invalidate their token', async () => {
      // Step 1: Register a user
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);
      
      const token = registerResponse.body.data.token;
      
      // Step 2: Verify the token works
      await request(app)
        .get('/api/auth/verify-token')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      
      // Step 3: Logout the user
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      
      // Step 4: Try to use the token after logout (should fail)
      await request(app)
        .get('/api/auth/verify-token')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });
  });
  
  describe('Password Reset Flow', () => {
    const testUser = {
      libraryCardId: 'ABC-123456',
      email: 'reset@example.com',
      password: 'Password1!',
      name: 'Reset Test'
    };
    
    it('should complete the password reset flow', async () => {
      // Step 1: Register a user
      await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);
      
      // Step 2: Initiate password reset
      await request(app)
        .post('/api/auth/reset-password')
        .send({ email: testUser.email })
        .expect(200);
      
      // Step 3: Get the reset token (in a real app this would be sent via email)
      // For testing, we'll extract it directly from the service
      const resetTokens = Array.from((authService as any).passwordResetTokens.entries());
      expect(resetTokens.length).toBe(1);
      
      const [resetToken, resetData] = resetTokens[0];
      expect(resetData.email).toBe(testUser.email);
      
      // Step 4: Validate the reset token
      const validateResponse = await request(app)
        .get(`/api/auth/reset-password/validate/${resetToken}`)
        .expect(200);
      
      expect(validateResponse.body.data.valid).toBe(true);
      
      // Step 5: Complete the password reset
      const newPassword = 'NewPassword1!';
      await request(app)
        .post('/api/auth/reset-password/complete')
        .send({
          token: resetToken,
          newPassword
        })
        .expect(200);
      
      // Step 6: Try to login with the new password
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: newPassword
        })
        .expect(200);
      
      expect(loginResponse.body.data).toHaveProperty('token');
      
      // Step 7: Try to login with the old password (should fail)
      await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password
        })
        .expect(401);
    });
    
    it('should reject password reset with invalid token', async () => {
      // Try to complete password reset with invalid token
      await request(app)
        .post('/api/auth/reset-password/complete')
        .send({
          token: 'invalid-token',
          newPassword: 'NewPassword1!'
        })
        .expect(400);
    });
    
    it('should reject password reset with weak password', async () => {
      // Step 1: Register a user
      await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);
      
      // Step 2: Initiate password reset
      await request(app)
        .post('/api/auth/reset-password')
        .send({ email: testUser.email })
        .expect(200);
      
      // Get the reset token
      const resetTokens = Array.from((authService as any).passwordResetTokens.entries());
      const [resetToken] = resetTokens[0];
      
      // Step 3: Try to complete password reset with weak password
      await request(app)
        .post('/api/auth/reset-password/complete')
        .send({
          token: resetToken,
          newPassword: 'weak'
        })
        .expect(400);
    });
  });
  
  describe('Token Validation and Error Handling', () => {
    it('should reject requests with invalid token format', async () => {
      await request(app)
        .get('/api/auth/verify-token')
        .set('Authorization', 'Bearer invalid-token-format')
        .expect(401);
    });
    
    it('should reject requests with missing token', async () => {
      await request(app)
        .get('/api/auth/verify-token')
        .expect(401);
    });
    
    it('should reject registration with invalid data', async () => {
      // Missing required fields
      await request(app)
        .post('/api/auth/register')
        .send({})
        .expect(400);
      
      // Invalid email format
      await request(app)
        .post('/api/auth/register')
        .send({
          libraryCardId: 'ABC-123456',
          email: 'invalid-email',
          password: 'Password1!',
          name: 'Test User'
        })
        .expect(400);
      
      // Invalid library card format
      await request(app)
        .post('/api/auth/register')
        .send({
          libraryCardId: 'invalid',
          email: 'test@example.com',
          password: 'Password1!',
          name: 'Test User'
        })
        .expect(400);
      
      // Weak password
      await request(app)
        .post('/api/auth/register')
        .send({
          libraryCardId: 'ABC-123456',
          email: 'test@example.com',
          password: 'weak',
          name: 'Test User'
        })
        .expect(400);
    });
  });
});