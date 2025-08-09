import { v4 as uuidv4 } from 'uuid';
import { 
  ConversationSession, 
  ConversationMessage, 
  SearchContext,
  ConversationRequest,
  ConversationResponse,
  QueryIntent,
  CatalogItemSummary,
  RefineSearchRequest,
  Refinement
} from '../../../shared/src/types';
import { NLPService } from './nlp.service';
import { CatalogService } from './CatalogService';
import { logger } from '../utils/logger';
import { RedisClient } from '../utils/redis';

/**
 * Service for managing conversational search sessions
 */
export class ConversationService {
  private nlpService: NLPService;
  private catalogService: CatalogService;
  private redisClient: RedisClient | null;
  
  // In-memory session cache for quick access (in a real app, this would be Redis only)
  private sessionCache: Map<string, ConversationSession> = new Map();
  
  // Session TTL in seconds (24 hours)
  private readonly SESSION_TTL = 86400;

  constructor(
    nlpService: NLPService,
    catalogService: CatalogService,
    redisClient: RedisClient | null
  ) {
    this.nlpService = nlpService;
    this.catalogService = catalogService;
    this.redisClient = redisClient;
  }

  /**
   * Process a new message in a conversation
   * @param request The conversation request
   * @returns Conversation response with AI message and recommendations
   */
  public async processMessage(request: ConversationRequest): Promise<ConversationResponse> {
    try {
      // Get or create session
      let session: ConversationSession;
      
      if (request.sessionId) {
        session = await this.getSession(request.sessionId) || {} as ConversationSession;
        if (!session || session.userId !== request.userId) {
          throw new Error('Invalid session ID');
        }
      } else {
        session = this.createNewSession(request.userId);
      }
      
      // Create user message
      const userMessage: ConversationMessage = {
        id: uuidv4(),
        role: 'USER',
        content: request.message,
        timestamp: new Date()
      };
      
      // Add message to session
      session.messages.push(userMessage);
      
      // Analyze message with NLP
      const intent = await this.nlpService.analyzeText(request.message);
      
      // Update context based on intent
      this.updateContext(session.context, intent);
      
      // Generate recommendations based on context
      const recommendations = await this.generateRecommendations(session.context);
      
      // Create assistant response
      const assistantMessage = this.createAssistantResponse(intent, session.context, recommendations);
      
      // Add assistant message to session
      session.messages.push(assistantMessage);
      
      // Update session timestamp
      session.updatedAt = new Date();
      
      // Save updated session
      await this.saveSession(session);
      
      // Return response
      return {
        sessionId: session.id,
        message: assistantMessage,
        recommendations,
        context: session.context
      };
    } catch (error) {
      logger.error('Error processing conversation message', { error, request });
      throw new Error('Failed to process conversation message');
    }
  }

  /**
   * Get a conversation session by ID
   * @param sessionId The session ID
   * @returns The conversation session or null if not found
   */
  public async getSession(sessionId: string): Promise<ConversationSession | null> {
    try {
      // Check in-memory cache first
      if (this.sessionCache.has(sessionId)) {
        return this.sessionCache.get(sessionId) || null;
      }
      
      // Try to get from Redis if available
      let sessionJson = null;
      if (this.redisClient) {
        try {
          sessionJson = await this.redisClient.get(`conversation:${sessionId}`);
        } catch (error) {
          // Silently fall back to in-memory cache
        }
      }
      if (!sessionJson) {
        return null;
      }
      
      // Parse and return session
      const session = JSON.parse(sessionJson) as ConversationSession;
      
      // Convert string dates back to Date objects
      session.createdAt = new Date(session.createdAt);
      session.updatedAt = new Date(session.updatedAt);
      session.messages.forEach(msg => {
        msg.timestamp = new Date(msg.timestamp);
      });
      
      // Update cache
      this.sessionCache.set(sessionId, session);
      
      return session;
    } catch (error) {
      logger.error('Error getting conversation session', { error, sessionId });
      throw new Error('Failed to retrieve conversation session');
    }
  }
  
  /**
   * Refine search based on previous conversation context
   * @param request The refinement request
   * @returns Conversation response with AI message and recommendations
   */
  public async refineSearch(request: RefineSearchRequest): Promise<ConversationResponse> {
    try {
      // Get session
      const session = await this.getSession(request.sessionId);
      if (!session || session.userId !== request.userId) {
        throw new Error('Invalid session ID');
      }
      
      // Create system message for refinement
      const refinementMessage: ConversationMessage = {
        id: uuidv4(),
        role: 'SYSTEM',
        content: 'Search refinement applied',
        timestamp: new Date()
      };
      
      // Add message to session
      session.messages.push(refinementMessage);
      
      // Apply refinements to context
      this.applyRefinements(session.context, request.refinements);
      
      // Generate recommendations based on updated context
      const recommendations = await this.generateRecommendations(session.context);
      
      // Create assistant response
      const assistantMessage = this.createRefinementAssistantResponse(session.context, recommendations);
      
      // Add assistant message to session
      session.messages.push(assistantMessage);
      
      // Update session timestamp
      session.updatedAt = new Date();
      
      // Save updated session
      await this.saveSession(session);
      
      // Return response
      return {
        sessionId: session.id,
        message: assistantMessage,
        recommendations,
        context: session.context
      };
    } catch (error) {
      logger.error('Error refining search', { error, request });
      throw new Error('Failed to refine search');
    }
  }
  
  /**
   * Apply refinements to search context
   * @param context The current search context
   * @param refinements The refinements to apply
   */
  private applyRefinements(context: SearchContext, refinements: Refinement[]): void {
    // Add refinements to context
    if (!context.refinements) {
      context.refinements = [];
    }
    
    for (const refinement of refinements) {
      // Add refinement to history
      context.refinements.push({
        type: refinement.type,
        value: refinement.value,
        timestamp: new Date()
      });
      
      // Apply refinement to context
      switch (refinement.type) {
        case 'GENRE':
          if (!context.genres) context.genres = [];
          if (!context.genres.includes(refinement.value)) {
            context.genres.push(refinement.value);
          }
          break;
          
        case 'AUTHOR':
          if (!context.authors) context.authors = [];
          if (!context.authors.includes(refinement.value)) {
            context.authors.push(refinement.value);
          }
          break;
          
        case 'MOOD':
          if (!context.moods) context.moods = [];
          if (!context.moods.includes(refinement.value)) {
            context.moods.push(refinement.value);
          }
          break;
          
        case 'FORMAT':
          if (!context.format) context.format = [];
          if (!context.format.includes(refinement.value)) {
            context.format.push(refinement.value);
          }
          break;
          
        case 'AGE_GROUP':
          context.ageGroup = refinement.value;
          break;
          
        case 'TIMEFRAME':
          context.timeframe = refinement.value;
          break;
          
        case 'EXCLUDE_GENRE':
          if (!context.excludeGenres) context.excludeGenres = [];
          if (!context.excludeGenres.includes(refinement.value)) {
            context.excludeGenres.push(refinement.value);
          }
          // Also remove from included genres if present
          if (context.genres) {
            context.genres = context.genres.filter(g => g !== refinement.value);
          }
          break;
          
        case 'EXCLUDE_AUTHOR':
          if (!context.excludeAuthors) context.excludeAuthors = [];
          if (!context.excludeAuthors.includes(refinement.value)) {
            context.excludeAuthors.push(refinement.value);
          }
          // Also remove from included authors if present
          if (context.authors) {
            context.authors = context.authors.filter(a => a !== refinement.value);
          }
          break;
      }
    }
  }
  
  /**
   * Create an assistant response for search refinement
   * @param context The search context
   * @param recommendations The generated recommendations
   * @returns Assistant message
   */
  private createRefinementAssistantResponse(
    context: SearchContext,
    recommendations: CatalogItemSummary[]
  ): ConversationMessage {
    let responseContent = '';
    
    if (recommendations.length === 0) {
      responseContent = "I couldn't find any books matching your refined criteria. Would you like to try something else?";
    } else {
      responseContent = "Based on your refinements, here are some books you might like:";
      
      // Add context-specific messaging
      if (context.genres && context.genres.length > 0) {
        responseContent += ` I've focused on ${context.genres.join(', ')} books.`;
      }
      
      if (context.moods && context.moods.length > 0) {
        responseContent += ` These should match the ${context.moods.join(', ')} mood you're looking for.`;
      }
      
      if (context.authors && context.authors.length > 0) {
        responseContent += ` I've included works by ${context.authors.join(', ')}.`;
      }
      
      if (context.excludeGenres && context.excludeGenres.length > 0) {
        responseContent += ` I've excluded ${context.excludeGenres.join(', ')} as requested.`;
      }
    }
    
    return {
      id: uuidv4(),
      role: 'ASSISTANT',
      content: responseContent,
      recommendations: recommendations.map(r => r.id),
      timestamp: new Date()
    };
  }

  /**
   * Create a new conversation session
   * @param userId The user ID
   * @returns A new conversation session
   */
  private createNewSession(userId: string): ConversationSession {
    const now = new Date();
    const session: ConversationSession = {
      id: uuidv4(),
      userId,
      messages: [],
      context: {
        previousQueries: [],
        refinements: []
      },
      createdAt: now,
      updatedAt: now
    };
    
    return session;
  }

  /**
   * Save a conversation session
   * @param session The session to save
   */
  private async saveSession(session: ConversationSession): Promise<void> {
    try {
      // Update in-memory cache
      this.sessionCache.set(session.id, session);
      
      // Save to Redis with TTL if available
      if (this.redisClient) {
        try {
          await this.redisClient.setEx(
            `conversation:${session.id}`,
            this.SESSION_TTL,
            JSON.stringify(session)
          );
        } catch (error) {
          // Silently fall back to in-memory storage
        }
      }
    } catch (error) {
      logger.error('Error saving conversation session', { error, sessionId: session.id });
      throw new Error('Failed to save conversation session');
    }
  }

  /**
   * Update search context based on intent
   * @param context The current search context
   * @param intent The recognized intent
   */
  private updateContext(context: SearchContext, intent: QueryIntent): void {
    // Add entities to context
    for (const entity of intent.entities) {
      switch (entity.type) {
        case 'GENRE':
          if (!context.genres) context.genres = [];
          if (!context.genres.includes(entity.value)) {
            context.genres.push(entity.value);
          }
          break;
          
        case 'AUTHOR':
          if (!context.authors) context.authors = [];
          if (!context.authors.includes(entity.value)) {
            context.authors.push(entity.value);
          }
          break;
          
        case 'MOOD':
          if (!context.moods) context.moods = [];
          if (!context.moods.includes(entity.value)) {
            context.moods.push(entity.value);
          }
          break;
          
        case 'FORMAT':
          if (!context.format) context.format = [];
          if (!context.format.includes(entity.value)) {
            context.format.push(entity.value);
          }
          break;
          
        case 'AGE_GROUP':
          context.ageGroup = entity.value;
          break;
          
        case 'TIMEFRAME':
          context.timeframe = entity.value;
          break;
      }
    }
    
    // Add refinement if this is a refinement intent
    if (intent.primaryIntent === 'REFINEMENT' && intent.entities.length > 0) {
      if (!context.refinements) context.refinements = [];
      
      for (const entity of intent.entities) {
        context.refinements.push({
          type: entity.type,
          value: entity.value,
          timestamp: new Date()
        });
      }
    }
  }

  /**
   * Generate recommendations based on search context
   * @param context The search context
   * @returns List of recommended catalog items
   */
  private async generateRecommendations(context: SearchContext): Promise<CatalogItemSummary[]> {
    try {
      // In a real implementation, this would call the catalog service
      // For now, return mock recommendations
      return [
        {
          id: '1',
          title: 'The Hitchhiker\'s Guide to the Galaxy',
          author: 'Douglas Adams',
          coverImageUrl: 'https://example.com/covers/hitchhiker.jpg',
          availability: 'AVAILABLE'
        },
        {
          id: '2',
          title: 'Dune',
          author: 'Frank Herbert',
          coverImageUrl: 'https://example.com/covers/dune.jpg',
          availability: 'CHECKED_OUT'
        },
        {
          id: '3',
          title: 'Foundation',
          author: 'Isaac Asimov',
          coverImageUrl: 'https://example.com/covers/foundation.jpg',
          availability: 'AVAILABLE'
        }
      ];
    } catch (error) {
      logger.error('Error generating recommendations', { error, context });
      return [];
    }
  }

  /**
   * Create an assistant response based on intent and context
   * @param intent The recognized intent
   * @param context The search context
   * @param recommendations The generated recommendations
   * @returns Assistant message
   */
  private createAssistantResponse(
    intent: QueryIntent,
    context: SearchContext,
    recommendations: CatalogItemSummary[]
  ): ConversationMessage {
    let responseContent = '';
    
    switch (intent.primaryIntent) {
      case 'DISCOVERY':
        responseContent = this.createDiscoveryResponse(context, recommendations);
        break;
        
      case 'SPECIFIC_SEARCH':
        responseContent = this.createSpecificSearchResponse(intent, recommendations);
        break;
        
      case 'REFINEMENT':
        responseContent = this.createRefinementResponse(intent, context, recommendations);
        break;
        
      case 'INFORMATION':
        responseContent = this.createInformationResponse(intent);
        break;
        
      case 'HELP':
        responseContent = this.createHelpResponse();
        break;
        
      default:
        responseContent = "I'm not sure how to help with that. Could you try rephrasing your question?";
    }
    
    return {
      id: uuidv4(),
      role: 'ASSISTANT',
      content: responseContent,
      recommendations: recommendations.map(r => r.id),
      timestamp: new Date()
    };
  }

  /**
   * Create a response for discovery intent
   */
  private createDiscoveryResponse(context: SearchContext, recommendations: CatalogItemSummary[]): string {
    if (recommendations.length === 0) {
      return "I couldn't find any books matching your interests. Could you try a different topic?";
    }
    
    let response = "Here are some books I think you might enjoy:";
    
    // Add context-specific messaging
    if (context.genres && context.genres.length > 0) {
      response += ` I've focused on ${context.genres.join(', ')} as you requested.`;
    }
    
    if (context.moods && context.moods.length > 0) {
      response += ` These should match the ${context.moods.join(', ')} mood you're looking for.`;
    }
    
    return response;
  }

  /**
   * Create a response for specific search intent
   */
  private createSpecificSearchResponse(intent: QueryIntent, recommendations: CatalogItemSummary[]): string {
    const authorEntity = intent.entities.find(e => e.type === 'AUTHOR');
    const titleEntity = intent.entities.find(e => e.type === 'TITLE');
    
    if (recommendations.length === 0) {
      if (authorEntity && titleEntity) {
        return `I couldn't find "${titleEntity.value}" by ${authorEntity.value}. Would you like to see other books by this author?`;
      } else if (authorEntity) {
        return `I couldn't find any books by ${authorEntity.value}. Would you like to try another author?`;
      } else if (titleEntity) {
        return `I couldn't find any books titled "${titleEntity.value}". Would you like to try a different title?`;
      } else {
        return "I couldn't find any books matching your search. Could you provide more details?";
      }
    }
    
    if (authorEntity && titleEntity) {
      return `Here's what I found for "${titleEntity.value}" by ${authorEntity.value}:`;
    } else if (authorEntity) {
      return `Here are some books by ${authorEntity.value}:`;
    } else if (titleEntity) {
      return `Here's what I found for "${titleEntity.value}":`;
    } else {
      return "Here are some books that match your search:";
    }
  }

  /**
   * Create a response for refinement intent
   */
  private createRefinementResponse(
    intent: QueryIntent,
    context: SearchContext,
    recommendations: CatalogItemSummary[]
  ): string {
    if (recommendations.length === 0) {
      return "I couldn't find any books matching your refined criteria. Would you like to try something else?";
    }
    
    let response = "Based on your refinement, here are some books you might like:";
    
    // Add context about the refinement
    const genreEntity = intent.entities.find(e => e.type === 'GENRE');
    const moodEntity = intent.entities.find(e => e.type === 'MOOD');
    
    if (genreEntity) {
      response += ` I've focused on ${genreEntity.value} books.`;
    }
    
    if (moodEntity) {
      response += ` These should match the ${moodEntity.value} mood you're looking for.`;
    }
    
    return response;
  }

  /**
   * Create a response for information intent
   */
  private createInformationResponse(intent: QueryIntent): string {
    // This would be more sophisticated in a real implementation
    return "I'd be happy to provide information about that. Could you be more specific about what you'd like to know?";
  }

  /**
   * Create a response for help intent
   */
  private createHelpResponse(): string {
    return "I can help you find books and other library materials. You can ask me for recommendations by genre, author, or mood. For example, you could say 'I'm looking for science fiction books' or 'Recommend me something uplifting'. What kind of books are you interested in?";
  }
}