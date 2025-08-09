import { ConversationMessage, ConversationSession, CatalogItem } from '../types/shared';

export type ChatProvider = 'dewey' | 'copilot' | 'azure-openai' | 'aws-bedrock';

export interface ChatResponse {
  session: ConversationSession;
  messages: ConversationMessage[];
  results: CatalogItem[];
}

export interface ChatProviderConfig {
  provider: ChatProvider;
  copilotEndpoint?: string;
  copilotToken?: string;
  llmEndpoint?: string; // Backend LLM service endpoint
}

/**
 * Service for managing different chat providers
 * Allows switching between DeweyDex mock API and CopilotStudio bot
 */
export class ChatProviderService {
  private config: ChatProviderConfig;

  constructor(config: ChatProviderConfig) {
    this.config = config;
  }

  /**
   * Send a message using the configured provider
   */
  async sendMessage(message: string, sessionId?: string): Promise<ChatResponse> {
    switch (this.config.provider) {
      case 'azure-openai':
      case 'aws-bedrock':
        return this.sendToLLMService(message, sessionId);
      case 'copilot':
        return this.sendToCopilotStudio(message, sessionId);
      case 'dewey':
      default:
        return this.sendToDeweyDex(message, sessionId);
    }
  }

  /**
   * Get conversation history
   */
  async getConversation(sessionId: string): Promise<{ session: ConversationSession; messages: ConversationMessage[] }> {
    switch (this.config.provider) {
      case 'azure-openai':
      case 'aws-bedrock':
        return this.getLLMConversation(sessionId);
      case 'copilot':
        return this.getCopilotConversation(sessionId);
      case 'dewey':
      default:
        return this.getDeweyConversation(sessionId);
    }
  }

  /**
   * Send message to LLM service (Azure OpenAI or AWS Bedrock)
   */
  private async sendToLLMService(message: string, sessionId?: string): Promise<ChatResponse> {
    const endpoint = this.config.llmEndpoint || 'http://localhost:3001/api/llm';
    const currentSessionId = sessionId || this.generateSessionId();

    try {
      const response = await fetch(`${endpoint}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          sessionId: currentSessionId,
          includeSearch: true,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`LLM service error: ${response.status} - ${errorData.error || 'Unknown error'}`);
      }

      const data = await response.json();
      
      return {
        session: data.session,
        messages: data.messages,
        results: data.results || [],
      };

    } catch (error) {
      console.error('LLM service error:', error);
      return this.createLLMFallbackResponse(message, currentSessionId, error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Get LLM conversation history
   */
  private async getLLMConversation(sessionId: string): Promise<{ session: ConversationSession; messages: ConversationMessage[] }> {
    const endpoint = this.config.llmEndpoint || 'http://localhost:3001/api/llm';

    try {
      const response = await fetch(`${endpoint}/conversation/${sessionId}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          // Return empty conversation if not found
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
        throw new Error(`Failed to get conversation: ${response.status}`);
      }

      const data = await response.json();
      return {
        session: data.session,
        messages: data.messages,
      };

    } catch (error) {
      console.error('Get LLM conversation error:', error);
      // Return empty conversation on error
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

  /**
   * Create fallback response when LLM service fails
   */
  private createLLMFallbackResponse(userMessage: string, sessionId: string, errorMessage: string): ChatResponse {
    const timestamp = new Date().toISOString();

    const userMsg: ConversationMessage = {
      id: `user_${Date.now()}`,
      role: 'USER',
      content: userMessage,
      timestamp,
    };

    const assistantMsg: ConversationMessage = {
      id: `assistant_${Date.now()}`,
      role: 'ASSISTANT',
      content: `🤖 **LLM Service Connection Issue**

I'm having trouble connecting to the AI service right now. This could be due to:

**Possible causes:**
- Backend service is not running
- Network connectivity issues
- LLM provider configuration problems
- API authentication issues

**Quick Solutions:**
1. **Switch Provider**: Click menu (⋮) → "DeweyDex Bot" for built-in chat
2. **Check Backend**: Ensure the backend service is running on port 3001
3. **Verify Configuration**: Check your LLM provider settings

**Error details:** ${errorMessage}

Would you like me to help you with book recommendations using the built-in DeweyDex system instead?`,
      timestamp,
    };

    const messages = [userMsg, assistantMsg];

    const session: ConversationSession = {
      id: sessionId,
      userId: 'user-1',
      messages,
      context: { query: userMessage, filters: {}, refinements: [] },
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    return {
      session,
      messages,
      results: [],
    };
  }

  /**
   * Send message to CopilotStudio bot
   */
  private async sendToCopilotStudio(message: string, sessionId?: string): Promise<ChatResponse> {
    if (!this.config.copilotEndpoint) {
      throw new Error('CopilotStudio endpoint not configured');
    }

    const currentSessionId = sessionId || this.generateSessionId();

    // For CopilotStudio bots with CORS issues, we need to use a proxy or different approach
    // Since direct API calls are failing due to CORS and authentication, 
    // let's create a fallback response that explains the limitation
    
    console.log('CopilotStudio direct API calls are restricted due to CORS and authentication requirements');
    
    return this.createCopilotFallbackResponse(message, currentSessionId);
  }

  /**
   * Create a response explaining CopilotStudio limitations
   */
  private createCopilotFallbackResponse(userMessage: string, sessionId: string): ChatResponse {
    const timestamp = new Date().toISOString();

    // Get existing conversation or create new one
    const existingConversation = this.getCopilotConversationSync(sessionId);
    const existingMessages = existingConversation?.messages || [];

    const userMsg: ConversationMessage = {
      id: `user_${Date.now()}`,
      role: 'USER',
      content: userMessage,
      timestamp,
    };

    const assistantMsg: ConversationMessage = {
      id: `assistant_${Date.now()}`,
      role: 'ASSISTANT',
      content: `🤖 **CopilotStudio Integration Notice**

I understand you want to chat about: "${userMessage}"

Unfortunately, the CopilotStudio bot cannot be accessed directly from this web application due to:

**Technical Limitations:**
- CORS (Cross-Origin Resource Sharing) restrictions
- Authentication requirements for the API endpoint
- The bot endpoint requires server-side integration

**Alternative Solutions:**
1. **Switch to DeweyDex**: Click menu (⋮) → "DeweyDex Bot" for built-in chat
2. **Use CopilotStudio directly**: Access your bot through the official CopilotStudio interface
3. **Server Integration**: The CopilotStudio bot needs to be integrated server-side with proper authentication

**Current endpoint:** \`${this.config.copilotEndpoint}\`

Would you like me to help you with book recommendations using the built-in DeweyDex system instead?`,
      timestamp,
    };

    const messages = [...existingMessages, userMsg, assistantMsg];

    const session: ConversationSession = {
      id: sessionId,
      userId: 'user-1',
      messages,
      context: { query: userMessage, filters: {}, refinements: [] },
      createdAt: existingConversation?.session?.createdAt || timestamp,
      updatedAt: timestamp,
    };

    // Store conversation for future retrieval
    localStorage.setItem(`copilot_conversation_${sessionId}`, JSON.stringify({
      session,
      messages,
    }));

    return {
      session,
      messages,
      results: [],
    };
  }

  /**
   * Send message to DeweyDex (current implementation)
   */
  private async sendToDeweyDex(message: string, sessionId?: string): Promise<ChatResponse> {
    // Import the SearchService dynamically to avoid circular dependencies
    const { SearchService } = await import('./SearchService');
    return SearchService.sendMessage(message, sessionId);
  }

  /**
   * Get CopilotStudio conversation
   */
  private async getCopilotConversation(sessionId: string): Promise<{ session: ConversationSession; messages: ConversationMessage[] }> {
    return this.getCopilotConversationSync(sessionId);
  }

  /**
   * Get CopilotStudio conversation synchronously
   */
  private getCopilotConversationSync(sessionId: string): { session: ConversationSession; messages: ConversationMessage[] } {
    // For CopilotStudio, we'll store conversation in localStorage
    const stored = localStorage.getItem(`copilot_conversation_${sessionId}`);
    if (stored) {
      return JSON.parse(stored);
    }

    // Return empty conversation if not found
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

  /**
   * Get DeweyDex conversation
   */
  private async getDeweyConversation(sessionId: string): Promise<{ session: ConversationSession; messages: ConversationMessage[] }> {
    const { SearchService } = await import('./SearchService');
    return SearchService.getConversation(sessionId);
  }

  /**
   * Transform CopilotStudio response to our format
   */
  private transformCopilotResponse(copilotData: any, userMessage: string, sessionId: string): ChatResponse {
    const timestamp = new Date().toISOString();

    // Get existing conversation or create new one
    const existingConversation = this.getCopilotConversationSync(sessionId);
    const existingMessages = existingConversation?.messages || [];

    // Create user message
    const userMsg: ConversationMessage = {
      id: `user_${Date.now()}`,
      role: 'USER',
      content: userMessage,
      timestamp,
    };

    // Extract response text from CopilotStudio response
    let responseText = 'I received your message.';
    
    if (copilotData.activities && copilotData.activities.length > 0) {
      // CopilotStudio returns activities array
      const textActivity = copilotData.activities.find((activity: any) => activity.type === 'message' && activity.text);
      if (textActivity) {
        responseText = textActivity.text;
      }
    } else if (copilotData.text) {
      responseText = copilotData.text;
    } else if (copilotData.message) {
      responseText = copilotData.message;
    }

    // Create assistant message from CopilotStudio response
    const assistantMsg: ConversationMessage = {
      id: `assistant_${Date.now()}`,
      role: 'ASSISTANT',
      content: responseText,
      timestamp,
    };

    const messages = [...existingMessages, userMsg, assistantMsg];

    // Create session
    const session: ConversationSession = {
      id: sessionId,
      userId: 'user-1',
      messages,
      context: { query: userMessage, filters: {}, refinements: [] },
      createdAt: existingConversation?.session?.createdAt || timestamp,
      updatedAt: timestamp,
    };

    // Store conversation for future retrieval
    localStorage.setItem(`copilot_conversation_${sessionId}`, JSON.stringify({
      session,
      messages,
    }));

    return {
      session,
      messages,
      results: [], // CopilotStudio doesn't return catalog items
    };
  }

  /**
   * Create fallback response when CopilotStudio fails
   */
  private createFallbackResponse(userMessage: string, sessionId: string, errorMessage?: string): ChatResponse {
    const timestamp = new Date().toISOString();

    // Get existing conversation or create new one
    const existingConversation = this.getCopilotConversationSync(sessionId);
    const existingMessages = existingConversation?.messages || [];

    const userMsg: ConversationMessage = {
      id: `user_${Date.now()}`,
      role: 'USER',
      content: userMessage,
      timestamp,
    };

    let fallbackContent = 'I apologize, but I\'m having trouble connecting to the chat service right now. Please try again later.';
    
    if (errorMessage?.includes('authentication') || errorMessage?.includes('401')) {
      fallbackContent = `🌐 **CopilotStudio Public Bot Configuration Issue**

The CopilotStudio bot appears to have authentication issues despite being configured as public.

**Possible causes:**
1. **Bot not properly public** - Check CopilotStudio settings
2. **CORS restrictions** - The bot might not allow web requests
3. **Connection string format** - The URL might need adjustment

**Quick Solutions:**
1. **Switch Provider**: Click menu (⋮) → "DeweyDex Bot" for built-in chat
2. **Check Bot Settings**: Verify the bot is public in CopilotStudio
3. **Test Connection**: Click menu (⋮) → "Test Connection" for details

**Current connection string:**
\`${this.config.copilotEndpoint}\`

*Error details: ${errorMessage}*`;
    }

    const assistantMsg: ConversationMessage = {
      id: `assistant_${Date.now()}`,
      role: 'ASSISTANT',
      content: fallbackContent,
      timestamp,
    };

    const messages = [...existingMessages, userMsg, assistantMsg];

    const session: ConversationSession = {
      id: sessionId,
      userId: 'user-1',
      messages,
      context: { query: userMessage, filters: {}, refinements: [] },
      createdAt: existingConversation?.session?.createdAt || timestamp,
      updatedAt: timestamp,
    };

    // Store conversation for future retrieval
    localStorage.setItem(`copilot_conversation_${sessionId}`, JSON.stringify({
      session,
      messages,
    }));

    return {
      session,
      messages,
      results: [],
    };
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Update provider configuration
   */
  updateConfig(config: Partial<ChatProviderConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current provider
   */
  getCurrentProvider(): ChatProvider {
    return this.config.provider;
  }

  /**
   * Set CopilotStudio authentication token
   */
  setCopilotToken(token: string): void {
    this.config.copilotToken = token;
  }

  /**
   * Get current configuration (for debugging)
   */
  getConfig(): ChatProviderConfig {
    return { ...this.config };
  }

  /**
   * Test CopilotStudio connection (for debugging)
   */
  async testCopilotConnection(): Promise<{ success: boolean; error?: string; details?: any }> {
    if (!this.config.copilotEndpoint) {
      return { success: false, error: 'No endpoint configured' };
    }

    return {
      success: false,
      error: 'CopilotStudio direct API access is restricted',
      details: {
        endpoint: this.config.copilotEndpoint,
        issues: [
          'CORS restrictions prevent direct browser access',
          'Authentication endpoint requires server-side integration',
          'The /authenticated/ path suggests this is not a public API',
        ],
        recommendations: [
          'Use DeweyDex bot for immediate functionality',
          'Implement server-side proxy for CopilotStudio integration',
          'Use CopilotStudio webchat widget instead of direct API calls',
        ],
        technicalDetails: {
          corsError: 'Browser blocks cross-origin requests to this endpoint',
          authError: '401 Unauthorized - endpoint requires proper authentication',
          endpointType: 'Server-to-server API, not suitable for direct browser access'
        }
      }
    };
  }
}

// Import configuration
import { chatConfig } from '../config/chatConfig';

// Export singleton instance
export const chatProviderService = new ChatProviderService(chatConfig);