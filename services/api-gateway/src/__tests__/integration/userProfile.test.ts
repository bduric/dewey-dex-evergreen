import request from 'supertest';
import { createApp } from '../../app';
import { Express } from 'express';
import { ServiceContainer } from '../../services/ServiceContainer';
import jwt from 'jsonwebtoken';
import { config } from '../../config';

describe('User Profile API Integration Tests', () => {
  let app: Express;
  let authService: any;
  let userService: any;
  let testToken: string;
  
  beforeAll(async () => {
    app = await createApp();
    
    // Get service instances
    const serviceContainer = ServiceContainer.getInstance();
    authService = serviceContainer.getAuthService();
    userService = serviceContainer.getUserService();
    
    // Create a test token
    testToken = jwt.sign(
      { id: 'user_test123', email: 'test@example.com', isMinor: false },
      config.auth.jwtSecret,
      { expiresIn: '1h' }
    );
  });
  
  describe('GET /api/users/profile', () => {
    it('should return 401 if no token is provided', async () => {
      await request(app)
        .get('/api/users/profile')
        .expect(401);
    });
    
    it('should return user profile when authenticated', async () => {
      // Create a test user profile
      await userService.updateUserProfile('user_test123', {
        email: 'test@example.com',
        name: 'Test User',
        interests: ['fiction', 'history']
      });
      
      const response = await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${testToken}`)
        .expect(200);
      
      expect(response.body.data).toHaveProperty('email', 'test@example.com');
      expect(response.body.data).toHaveProperty('name', 'Test User');
      expect(response.body.data).toHaveProperty('interests');
      expect(response.body.data).not.toHaveProperty('hashedPassword');
    });
  });
  
  describe('PUT /api/users/profile', () => {
    it('should update user profile', async () => {
      const updateData = {
        name: 'Updated User',
        email: 'updated@example.com'
      };
      
      const response = await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${testToken}`)
        .send(updateData)
        .expect(200);
      
      expect(response.body.data).toHaveProperty('name', 'Updated User');
      expect(response.body.data).toHaveProperty('email', 'updated@example.com');
      
      // Verify the profile was actually updated
      const profile = await userService.getUserProfile('user_test123');
      expect(profile.name).toBe('Updated User');
      expect(profile.email).toBe('updated@example.com');
    });
    
    it('should return 400 for invalid data', async () => {
      const invalidData = {
        name: '1', // Too short
        email: 'invalid-email'
      };
      
      await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${testToken}`)
        .send(invalidData)
        .expect(400);
    });
  });
  
  describe('PUT /api/users/interests', () => {
    it('should update user interests', async () => {
      const interests = ['mystery', 'science', 'biography'];
      
      const response = await request(app)
        .put('/api/users/interests')
        .set('Authorization', `Bearer ${testToken}`)
        .send({ interests })
        .expect(200);
      
      expect(response.body.data.interests).toEqual(interests);
      
      // Verify the interests were actually updated
      const profile = await userService.getUserProfile('user_test123');
      expect(profile.interests).toEqual(interests);
    });
    
    it('should return 400 if interests is not an array', async () => {
      await request(app)
        .put('/api/users/interests')
        .set('Authorization', `Bearer ${testToken}`)
        .send({ interests: 'not-an-array' })
        .expect(400);
    });
  });
});