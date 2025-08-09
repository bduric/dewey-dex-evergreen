import { CatalogService } from './CatalogService';
import { ConversationResponse, CatalogItem } from '../types/shared';
import { CatalogSearchOptions } from '@shared/types/catalog';

/**
 * Search service for LLM integration
 * Wraps the CatalogService to provide search functionality for the LLM system
 */
export class SearchService {
  private static catalogService = new CatalogService();

  /**
   * Search catalog for items based on query
   */
  static async searchCatalog(query: string): Promise<{ results: CatalogItem[] }> {
    try {
      // Use the catalog service to search for items
      const searchResult = await this.catalogService.searchItems({
        query,
        limit: 10, // Limit results for LLM context
      });

      // Convert the results to match the expected format
      const results: CatalogItem[] = searchResult.items.map(item => ({
        ...item,
        availability: {
          ...item.availability,
          dueDate: item.availability.dueDate ? item.availability.dueDate.toISOString() : undefined
        }
      } as unknown as CatalogItem));

      return { results };
    } catch (error) {
      console.error('Search catalog error:', error);
      return { results: [] };
    }
  }

  /**
   * Send message (for compatibility with existing frontend)
   * This is a simplified version that just searches and returns results
   */
  static async sendMessage(message: string, sessionId?: string): Promise<ConversationResponse> {
    const timestamp = new Date().toISOString();
    const currentSessionId = sessionId || `session_${Date.now()}`;

    // Search for relevant items
    const searchResult = await this.searchCatalog(message);

    // Create a simple response
    const userMessage = {
      id: `user_${Date.now()}`,
      role: 'USER' as const,
      content: message,
      timestamp,
    };

    const assistantMessage = {
      id: `assistant_${Date.now()}`,
      role: 'ASSISTANT' as const,
      content: searchResult.results.length > 0 
        ? `I found ${searchResult.results.length} items related to "${message}". Here are some recommendations from our catalog.`
        : `I couldn't find any items matching "${message}" in our catalog. Try searching for different keywords or browse our categories.`,
      timestamp,
    };

    const session = {
      id: currentSessionId,
      userId: 'user-1',
      messages: [userMessage, assistantMessage],
      context: {
        query: message,
        filters: {},
        refinements: [],
      },
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    return {
      session,
      messages: [userMessage, assistantMessage],
      results: searchResult.results,
    };
  }

  /**
   * Get conversation (for compatibility)
   */
  static async getConversation(sessionId: string): Promise<{ session: any; messages: any[] }> {
    // This is a simplified implementation
    // In a real app, you'd store and retrieve conversations from a database
    return {
      session: {
        id: sessionId,
        userId: 'user-1',
        messages: [],
        context: { query: '', filters: {}, refinements: [] },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      messages: [],
    };
  }
}