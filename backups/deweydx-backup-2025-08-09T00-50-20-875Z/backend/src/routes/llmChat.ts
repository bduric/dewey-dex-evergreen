import express from 'express';
import { LLMService } from '../services/LLMService';
import { llmConfig } from '../config/llmConfig';
import { ConversationMessage, ConversationSession, CatalogItem } from '../types/shared';

const router = express.Router();
const llmService = new LLMService(llmConfig);

// In-memory conversation storage (replace with database in production)
const conversations = new Map<string, { session: ConversationSession; messages: ConversationMessage[] }>();

/**
 * Send message to LLM and get response
 */
router.post('/message', async (req, res) => {
  try {
    const { message, sessionId, includeSearch = true } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required' });
    }

    const currentSessionId = sessionId || generateSessionId();
    const timestamp = new Date().toISOString();

    // Get or create conversation
    let conversation = conversations.get(currentSessionId);
    if (!conversation) {
      conversation = {
        session: {
          id: currentSessionId,
          userId: 'user-1', // In production, get from authentication
          messages: [],
          context: { query: message, filters: {}, refinements: [] },
          createdAt: timestamp,
          updatedAt: timestamp,
        },
        messages: [],
      };
    }

    // Create user message
    const userMessage: ConversationMessage = {
      id: `user_${Date.now()}`,
      role: 'USER',
      content: message,
      timestamp,
    };

    // Add user message to conversation
    conversation.messages.push(userMessage);

    // Perform catalog search if enabled
    let catalogResults: CatalogItem[] = [];
    if (includeSearch && llmConfig.settings.enableCatalogSearch) {
      try {
        // Import SearchService dynamically to avoid circular dependencies
        const { SearchService } = await import('../services/SearchService');
        const searchResponse = await SearchService.searchCatalog(message);
        catalogResults = searchResponse.results || [];
      } catch (searchError) {
        console.warn('Catalog search failed:', searchError);
        // Continue without search results
      }
    }

    // Generate LLM response
    const llmResponse = await llmService.generateResponse({
      messages: conversation.messages,
      catalogContext: catalogResults,
      userQuery: message,
    });

    // Create assistant message
    const assistantMessage: ConversationMessage = {
      id: `assistant_${Date.now()}`,
      role: 'ASSISTANT',
      content: llmResponse.content,
      timestamp: new Date().toISOString(),
    };

    // Add assistant message to conversation
    conversation.messages.push(assistantMessage);

    // Update session
    conversation.session.messages = conversation.messages;
    conversation.session.updatedAt = new Date().toISOString();
    conversation.session.context.query = message;

    // Store conversation
    conversations.set(currentSessionId, conversation);

    // Return response
    res.json({
      session: conversation.session,
      messages: conversation.messages,
      results: catalogResults,
      llmInfo: {
        provider: llmService.getCurrentProvider(),
        model: llmResponse.model,
        usage: llmResponse.usage,
      },
    });

  } catch (error) {
    console.error('LLM chat error:', error);
    res.status(500).json({
      error: 'Failed to process message',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get conversation history
 */
router.get('/conversation/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const conversation = conversations.get(sessionId);

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json({
      session: conversation.session,
      messages: conversation.messages,
    });

  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({
      error: 'Failed to get conversation',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Clear conversation
 */
router.delete('/conversation/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    conversations.delete(sessionId);
    res.json({ success: true });

  } catch (error) {
    console.error('Clear conversation error:', error);
    res.status(500).json({
      error: 'Failed to clear conversation',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Update LLM configuration
 */
router.post('/config', (req, res) => {
  try {
    const { provider, prompts, settings } = req.body;

    // Validate provider
    const validProviders = ['azure-openai', 'aws-bedrock', 'dewey', 'copilot'];
    if (provider && !validProviders.includes(provider)) {
      return res.status(400).json({ error: 'Invalid provider' });
    }

    // Update configuration
    const updates: any = {};
    if (provider) updates.provider = provider;
    if (prompts) updates.prompts = { ...llmConfig.prompts, ...prompts };
    if (settings) updates.settings = { ...llmConfig.settings, ...settings };

    llmService.updateConfig(updates);

    res.json({
      success: true,
      currentConfig: {
        provider: llmService.getCurrentProvider(),
        prompts: llmConfig.prompts,
        settings: llmConfig.settings,
      },
    });

  } catch (error) {
    console.error('Update config error:', error);
    res.status(500).json({
      error: 'Failed to update configuration',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get current configuration
 */
router.get('/config', (req, res) => {
  try {
    res.json({
      provider: llmService.getCurrentProvider(),
      prompts: llmConfig.prompts,
      settings: llmConfig.settings,
      availableProviders: ['azure-openai', 'aws-bedrock', 'dewey', 'copilot'],
    });

  } catch (error) {
    console.error('Get config error:', error);
    res.status(500).json({
      error: 'Failed to get configuration',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Test LLM connection
 */
router.post('/test', async (req, res) => {
  try {
    const result = await llmService.testConnection();
    res.json(result);

  } catch (error) {
    console.error('Test connection error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to test connection',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Generate a unique session ID
 */
function generateSessionId(): string {
  return `llm_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export default router;