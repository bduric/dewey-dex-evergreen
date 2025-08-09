import { api } from './api';
import { 
  ConversationSession, 
  ConversationMessage, 
  CatalogItem
} from '../types/shared';

// Define types that aren't in shared.ts
interface ConversationRequest {
  message: string;
  sessionId?: string;
}

interface ConversationResponse {
  session: ConversationSession;
  messages: ConversationMessage[];
  results: CatalogItem[];
}

/**
 * Service for handling conversational search functionality
 */
export const SearchService = {
  /**
   * Send a message to the conversational search API
   * @param message The user's message
   * @param sessionId Optional session ID for continuing a conversation
   * @returns The conversation response with AI message and recommendations
   */
  sendMessage: async (message: string, sessionId?: string): Promise<ConversationResponse> => {
    const response = await api.search.conversation(message, sessionId);
    // The backend may return { reply, sessionId } or { messages, session, results }
    // UI should handle both cases
    return response.data;
  },

  /**
   * Get conversation history for a session
   * @param sessionId The conversation session ID
   * @returns The conversation session with messages
   */
  getConversation: async (sessionId: string): Promise<{ session: ConversationSession; messages: ConversationMessage[] }> => {
    const response = await api.search.getConversation(sessionId);
    return response.data;
  },

  /**
   * Refine search results with additional context
   * @param sessionId The conversation session ID
   * @param refinement The refinement text
   * @returns Updated recommendations based on the refinement
   */
  refineSearch: async (sessionId: string, refinement: string): Promise<{ results: CatalogItem[] }> => {
    const response = await api.search.refine(sessionId, refinement);
    return response.data;
  }
};