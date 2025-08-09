import { Request, Response } from 'express';
import { ConversationService } from '../services/conversation.service';
import { NLPService } from '../services/nlp.service';
import { CatalogService } from '../services/CatalogService';
import { RedisClient } from '../utils/redis';
import { logger } from '../utils/logger';
import { ConversationRequest, RefineSearchRequest } from '../../../shared/src/types';

/**
 * Controller for conversation-related endpoints
 */
export class ConversationController {
  private conversationService: ConversationService;
  
  constructor() {
    const nlpService = new NLPService();
    const catalogService = new CatalogService();
    
    // Initialize Redis client with error handling
    let redisClient: RedisClient | null = null;
    try {
      redisClient = new RedisClient();
    } catch (error) {
      // Silently continue without Redis
      redisClient = null;
    }
    
    this.conversationService = new ConversationService(
      nlpService,
      catalogService,
      redisClient
    );
  }

  /**
   * Process a new message in a conversation
   * @param req Express request
   * @param res Express response
   */
  public async processMessage(req: Request, res: Response): Promise<void> {
    try {
      const { userId, sessionId, message } = req.body;
      
      // Validate required fields
      if (!userId || !message) {
        res.status(400).json({
          error: {
            code: 'INVALID_REQUEST',
            message: 'userId and message are required'
          }
        });
        return;
      }
      
      const request: ConversationRequest = {
        userId,
        sessionId,
        message
      };
      
      const response = await this.conversationService.processMessage(request);
      
      res.status(200).json({
        data: response
      });
    } catch (error) {
      logger.error('Error processing conversation message', { error });
      res.status(500).json({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An error occurred while processing the conversation message'
        }
      });
    }
  }

  /**
   * Get conversation history by session ID
   * @param req Express request
   * @param res Express response
   */
  public async getConversation(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;
      const { userId } = req.query;
      
      // Validate required fields
      if (!sessionId) {
        res.status(400).json({
          error: {
            code: 'INVALID_REQUEST',
            message: 'sessionId is required'
          }
        });
        return;
      }
      
      const session = await this.conversationService.getSession(sessionId);
      
      // Check if session exists
      if (!session) {
        res.status(404).json({
          error: {
            code: 'NOT_FOUND',
            message: 'Conversation session not found'
          }
        });
        return;
      }
      
      // Check if user has access to this session
      if (session.userId !== userId) {
        res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have access to this conversation session'
          }
        });
        return;
      }
      
      res.status(200).json({
        data: session
      });
    } catch (error) {
      logger.error('Error getting conversation session', { error });
      res.status(500).json({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An error occurred while retrieving the conversation session'
        }
      });
    }
  }

  /**
   * Refine search based on previous conversation
   * @param req Express request
   * @param res Express response
   */
  public async refineSearch(req: Request, res: Response): Promise<void> {
    try {
      const { userId, sessionId, refinements } = req.body;
      
      // Validate required fields
      if (!userId || !sessionId || !refinements) {
        res.status(400).json({
          error: {
            code: 'INVALID_REQUEST',
            message: 'userId, sessionId, and refinements are required'
          }
        });
        return;
      }
      
      const request: RefineSearchRequest = {
        userId,
        sessionId,
        refinements
      };
      
      const response = await this.conversationService.refineSearch(request);
      
      res.status(200).json({
        data: response
      });
    } catch (error) {
      logger.error('Error refining search', { error });
      res.status(500).json({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An error occurred while refining the search'
        }
      });
    }
  }
}