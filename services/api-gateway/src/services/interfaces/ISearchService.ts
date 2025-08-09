import { BaseService } from './BaseService';

/**
 * Interface for AI Search Service
 * Handles conversational AI search and natural language processing
 */
export interface ISearchService extends BaseService {
  /**
   * Process conversational search query
   * @param userId User ID
   * @param message User message
   * @param sessionId Optional session ID for continuing conversation
   */
  processConversation(userId: string, message: string, sessionId?: string): Promise<any>;
  
  /**
   * Get conversation history
   * @param sessionId Session ID
   */
  getConversationHistory(sessionId: string): Promise<any>;
  
  /**
   * Refine search results based on user feedback
   * @param sessionId Session ID
   * @param refinement Refinement message
   */
  refineSearch(sessionId: string, refinement: string): Promise<any>;
  
  /**
   * Create new conversation session
   * @param userId User ID
   */
  createConversationSession(userId: string): Promise<string>;
}