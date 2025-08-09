import { ConversationService } from '../../services/conversation.service';
import { NLPService } from '../../services/nlp.service';
import { CatalogService } from '../../services/catalog.service';
import { MockRedisClient } from '../mocks/redis.mock';
import { 
  ConversationRequest, 
  ConversationResponse,
  QueryIntent,
  QueryEntity
} from '../../../../shared/src/types';

// Mock NLPService
jest.mock('../../services/nlp.service');
const MockedNLPService = NLPService as jest.MockedClass<typeof NLPService>;

// Mock CatalogService
jest.mock('../../services/catalog.service');
const MockedCatalogService = CatalogService as jest.MockedClass<typeof CatalogService>;

describe('ConversationService', () => {
  let conversationService: ConversationService;
  let nlpService: jest.Mocked<NLPService>;
  let catalogService: jest.Mocked<CatalogService>;
  let redisClient: MockRedisClient;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Create mock instances
    nlpService = new MockedNLPService() as jest.Mocked<NLPService>;
    catalogService = new MockedCatalogService() as jest.Mocked<CatalogService>;
    redisClient = new MockRedisClient();
    
    // Create service instance with mocks
    conversationService = new ConversationService(
      nlpService,
      catalogService,
      redisClient as any
    );
    
    // Setup default mock behavior
    nlpService.analyzeText.mockResolvedValue({
      primaryIntent: 'DISCOVERY',
      entities: [],
      confidence: 0.9
    });
    
    catalogService.search.mockResolvedValue([
      {
        id: '1',
        title: 'Test Book',
        author: 'Test Author',
        availability: 'AVAILABLE'
      }
    ]);
  });

  describe('processMessage', () => {
    it('should create a new session when no sessionId is provided', async () => {
      // Arrange
      const request: ConversationRequest = {
        userId: 'user123',
        message: 'I want to find a good book'
      };
      
      // Act
      const response = await conversationService.processMessage(request);
      
      // Assert
      expect(response).toBeDefined();
      expect(response.sessionId).toBeDefined();
      expect(response.message).toBeDefined();
      expect(response.message.role).toBe('ASSISTANT');
      expect(nlpService.analyzeText).toHaveBeenCalledWith(request.message);
    });

    it('should use existing session when sessionId is provided', async () => {
      // Arrange
      // First create a session
      const initialRequest: ConversationRequest = {
        userId: 'user123',
        message: 'I want to find a good book'
      };
      
      const initialResponse = await conversationService.processMessage(initialRequest);
      const sessionId = initialResponse.sessionId;
      
      // Now use that session
      const followupRequest: ConversationRequest = {
        sessionId,
        userId: 'user123',
        message: 'I want something funny'
      };
      
      // Mock NLP to return a mood entity
      nlpService.analyzeText.mockResolvedValueOnce({
        primaryIntent: 'REFINEMENT',
        entities: [
          {
            type: 'MOOD',
            value: 'humorous',
            confidence: 0.9
          }
        ],
        confidence: 0.9
      });
      
      // Act
      const response = await conversationService.processMessage(followupRequest);
      
      // Assert
      expect(response).toBeDefined();
      expect(response.sessionId).toBe(sessionId);
      expect(response.context.moods).toContain('humorous');
      expect(nlpService.analyzeText).toHaveBeenCalledWith(followupRequest.message);
    });

    it('should throw error when sessionId is invalid', async () => {
      // Arrange
      const request: ConversationRequest = {
        sessionId: 'invalid-session-id',
        userId: 'user123',
        message: 'I want to find a good book'
      };
      
      // Act & Assert
      await expect(conversationService.processMessage(request)).rejects.toThrow();
    });

    it('should update context based on recognized entities', async () => {
      // Arrange
      const request: ConversationRequest = {
        userId: 'user123',
        message: 'I want a science fiction book'
      };
      
      // Mock NLP to return a genre entity
      nlpService.analyzeText.mockResolvedValueOnce({
        primaryIntent: 'DISCOVERY',
        entities: [
          {
            type: 'GENRE',
            value: 'science fiction',
            confidence: 0.9
          }
        ],
        confidence: 0.9
      });
      
      // Act
      const response = await conversationService.processMessage(request);
      
      // Assert
      expect(response).toBeDefined();
      expect(response.context.genres).toContain('science fiction');
    });

    it('should generate appropriate response based on intent', async () => {
      // Arrange
      const request: ConversationRequest = {
        userId: 'user123',
        message: 'Help me find a book'
      };
      
      // Mock NLP to return HELP intent
      nlpService.analyzeText.mockResolvedValueOnce({
        primaryIntent: 'HELP',
        entities: [],
        confidence: 0.9
      });
      
      // Act
      const response = await conversationService.processMessage(request);
      
      // Assert
      expect(response).toBeDefined();
      expect(response.message.content).toContain('help');
    });
  });

  describe('getSession', () => {
    it('should return null for non-existent session', async () => {
      // Act
      const session = await conversationService.getSession('non-existent-id');
      
      // Assert
      expect(session).toBeNull();
    });

    it('should return session for valid sessionId', async () => {
      // Arrange
      // First create a session
      const request: ConversationRequest = {
        userId: 'user123',
        message: 'I want to find a good book'
      };
      
      const response = await conversationService.processMessage(request);
      const sessionId = response.sessionId;
      
      // Act
      const session = await conversationService.getSession(sessionId);
      
      // Assert
      expect(session).toBeDefined();
      expect(session?.id).toBe(sessionId);
      expect(session?.userId).toBe('user123');
      expect(session?.messages.length).toBe(2); // User message + assistant response
    });
  });
});