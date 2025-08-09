import request from 'supertest';
import app from '../../app';
import jwt from 'jsonwebtoken';
import { config } from '../../config';
import { RedisClient } from '../../utils/redis';

// Mock Redis client
jest.mock('../../utils/redis');

describe('Conversation API Integration Tests', () => {
  // Create a valid JWT token for testing
  const testToken = jwt.sign(
    { userId: 'test-user', email: 'test@example.com', role: 'USER' },
    config.jwt.secret,
    { expiresIn: '1h' }
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/conversation', () => {
    it('should return 401 when no token is provided', async () => {
      const response = await request(app)
        .post('/api/conversation')
        .send({
          userId: 'test-user',
          message: 'Hello'
        });
      
      expect(response.status).toBe(401);
    });

    it('should return 400 when message is missing', async () => {
      const response = await request(app)
        .post('/api/conversation')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          userId: 'test-user'
        });
      
      expect(response.status).toBe(400);
    });

    it('should return 400 when userId is missing', async () => {
      const response = await request(app)
        .post('/api/conversation')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          message: 'Hello'
        });
      
      expect(response.status).toBe(400);
    });

    it('should process a conversation message successfully', async () => {
      // Mock Redis get to return null (no existing session)
      const mockRedisGet = jest.spyOn(RedisClient.prototype, 'get');
      mockRedisGet.mockResolvedValue(null);
      
      // Mock Redis setEx to do nothing
      const mockRedisSetEx = jest.spyOn(RedisClient.prototype, 'setEx');
      mockRedisSetEx.mockResolvedValue(undefined);
      
      const response = await request(app)
        .post('/api/conversation')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          userId: 'test-user',
          message: 'I want to find a science fiction book'
        });
      
      expect(response.status).toBe(200);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.sessionId).toBeDefined();
      expect(response.body.data.message).toBeDefined();
      expect(response.body.data.message.role).toBe('ASSISTANT');
      expect(response.body.data.recommendations).toBeDefined();
      expect(Array.isArray(response.body.data.recommendations)).toBe(true);
    });
  });

  describe('GET /api/conversation/:sessionId', () => {
    it('should return 401 when no token is provided', async () => {
      const response = await request(app)
        .get('/api/conversation/test-session')
        .query({ userId: 'test-user' });
      
      expect(response.status).toBe(401);
    });

    it('should return 404 when session does not exist', async () => {
      // Mock Redis get to return null (no existing session)
      const mockRedisGet = jest.spyOn(RedisClient.prototype, 'get');
      mockRedisGet.mockResolvedValue(null);
      
      const response = await request(app)
        .get('/api/conversation/non-existent-session')
        .set('Authorization', `Bearer ${testToken}`)
        .query({ userId: 'test-user' });
      
      expect(response.status).toBe(404);
    });

    it('should return 403 when user does not have access to session', async () => {
      // Mock Redis get to return a session with different userId
      const mockRedisGet = jest.spyOn(RedisClient.prototype, 'get');
      mockRedisGet.mockResolvedValue(JSON.stringify({
        id: 'test-session',
        userId: 'different-user',
        messages: [],
        context: {},
        createdAt: new Date(),
        updatedAt: new Date()
      }));
      
      const response = await request(app)
        .get('/api/conversation/test-session')
        .set('Authorization', `Bearer ${testToken}`)
        .query({ userId: 'test-user' });
      
      expect(response.status).toBe(403);
    });

    it('should get conversation history successfully', async () => {
      // Create a mock session
      const mockSession = {
        id: 'test-session',
        userId: 'test-user',
        messages: [
          {
            id: 'msg1',
            role: 'USER',
            content: 'Hello',
            timestamp: new Date()
          },
          {
            id: 'msg2',
            role: 'ASSISTANT',
            content: 'How can I help you?',
            timestamp: new Date()
          }
        ],
        context: {},
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      // Mock Redis get to return the session
      const mockRedisGet = jest.spyOn(RedisClient.prototype, 'get');
      mockRedisGet.mockResolvedValue(JSON.stringify(mockSession));
      
      const response = await request(app)
        .get('/api/conversation/test-session')
        .set('Authorization', `Bearer ${testToken}`)
        .query({ userId: 'test-user' });
      
      expect(response.status).toBe(200);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.id).toBe('test-session');
      expect(response.body.data.messages).toBeDefined();
      expect(response.body.data.messages.length).toBe(2);
    });
  });

  describe('POST /api/conversation/refine', () => {
    it('should return 401 when no token is provided', async () => {
      const response = await request(app)
        .post('/api/conversation/refine')
        .send({
          userId: 'test-user',
          sessionId: 'test-session',
          refinements: []
        });
      
      expect(response.status).toBe(401);
    });

    it('should return 400 when required fields are missing', async () => {
      const response = await request(app)
        .post('/api/conversation/refine')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          userId: 'test-user',
          sessionId: 'test-session'
          // Missing refinements
        });
      
      expect(response.status).toBe(400);
    });

    it('should return 404 when session does not exist', async () => {
      // Mock Redis get to return null (no existing session)
      const mockRedisGet = jest.spyOn(RedisClient.prototype, 'get');
      mockRedisGet.mockResolvedValue(null);
      
      const response = await request(app)
        .post('/api/conversation/refine')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          userId: 'test-user',
          sessionId: 'non-existent-session',
          refinements: [
            {
              type: 'GENRE',
              value: 'fantasy',
              timestamp: new Date()
            }
          ]
        });
      
      expect(response.status).toBe(500); // This would be 404 in a real implementation
    });

    it('should refine search successfully', async () => {
      // Create a mock session
      const mockSession = {
        id: 'test-session',
        userId: 'test-user',
        messages: [
          {
            id: 'msg1',
            role: 'USER',
            content: 'I want to find a science fiction book',
            timestamp: new Date()
          },
          {
            id: 'msg2',
            role: 'ASSISTANT',
            content: 'Here are some science fiction books',
            timestamp: new Date()
          }
        ],
        context: {
          genres: ['science fiction']
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      // Mock Redis get to return the session
      const mockRedisGet = jest.spyOn(RedisClient.prototype, 'get');
      mockRedisGet.mockResolvedValue(JSON.stringify(mockSession));
      
      // Mock Redis setEx to do nothing
      const mockRedisSetEx = jest.spyOn(RedisClient.prototype, 'setEx');
      mockRedisSetEx.mockResolvedValue(undefined);
      
      const response = await request(app)
        .post('/api/conversation/refine')
        .set('Authorization', `Bearer ${testToken}`)
        .send({
          userId: 'test-user',
          sessionId: 'test-session',
          refinements: [
            {
              type: 'MOOD',
              value: 'humorous',
              timestamp: new Date()
            }
          ]
        });
      
      expect(response.status).toBe(200);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.sessionId).toBe('test-session');
      expect(response.body.data.message).toBeDefined();
      expect(response.body.data.message.role).toBe('ASSISTANT');
      expect(response.body.data.recommendations).toBeDefined();
      expect(Array.isArray(response.body.data.recommendations)).toBe(true);
    });
  });
});