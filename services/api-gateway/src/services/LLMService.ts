import { LLMProviderConfig } from '../config/llmConfig';
import { ConversationMessage, CatalogItem } from '../types/shared';

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model?: string;
}

export interface LLMRequest {
  messages: ConversationMessage[];
  catalogContext?: CatalogItem[];
  userQuery: string;
}

/**
 * Service for handling different LLM providers
 */
export class LLMService {
  private config: LLMProviderConfig;

  constructor(config: LLMProviderConfig) {
    this.config = config;
  }

  /**
   * Generate response using configured LLM provider
   */
  async generateResponse(request: LLMRequest): Promise<LLMResponse> {
    switch (this.config.provider) {
      case 'azure-openai':
        return this.generateAzureOpenAIResponse(request);
      case 'aws-bedrock':
        return this.generateBedrockResponse(request);
      case 'dewey' as any:
        return this.generateDeweyResponse(request);
      case 'copilot' as any:
        return this.generateCopilotResponse(request);
      default:
        throw new Error(`Unsupported LLM provider: ${this.config.provider}`);
    }
  }

  /**
   * Generate response using Azure OpenAI
   */
  private async generateAzureOpenAIResponse(request: LLMRequest): Promise<LLMResponse> {
    const { azureOpenAI } = this.config;
    if (!azureOpenAI?.endpoint || !azureOpenAI?.apiKey) {
      throw new Error('Azure OpenAI configuration missing');
    }

    const messages = this.buildMessageHistory(request);
    
    const requestBody = {
      messages,
      max_tokens: azureOpenAI.maxTokens || 1000,
      temperature: azureOpenAI.temperature || 0.7,
      stream: false,
    };

    const response = await fetch(
      `${azureOpenAI.endpoint}/openai/deployments/${azureOpenAI.deploymentName}/chat/completions?api-version=${azureOpenAI.apiVersion}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': azureOpenAI.apiKey,
        },
        body: JSON.stringify(requestBody),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Azure OpenAI API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    
    return {
      content: (data as any).choices[0]?.message?.content || 'No response generated',
      usage: (data as any).usage ? {
        promptTokens: (data as any).usage.prompt_tokens,
        completionTokens: (data as any).usage.completion_tokens,
        totalTokens: (data as any).usage.total_tokens,
      } : undefined,
      model: (data as any).model,
    };
  }

  /**
   * Generate response using AWS Bedrock
   */
  private async generateBedrockResponse(request: LLMRequest): Promise<LLMResponse> {
    const { awsBedrock } = this.config;
    if (!awsBedrock?.accessKeyId || !awsBedrock?.secretAccessKey) {
      throw new Error('AWS Bedrock configuration missing');
    }

    // Import AWS SDK dynamically
    const { BedrockRuntimeClient, InvokeModelCommand } = await import('@aws-sdk/client-bedrock-runtime');
    
    const client = new BedrockRuntimeClient({
      region: awsBedrock.region,
      credentials: {
        accessKeyId: awsBedrock.accessKeyId,
        secretAccessKey: awsBedrock.secretAccessKey,
      },
    });

    const messages = this.buildMessageHistory(request);
    const prompt = this.buildClaudePrompt(messages);

    const requestBody = {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: awsBedrock.maxTokens || 1000,
      temperature: awsBedrock.temperature || 0.7,
      messages: messages.filter(m => m.role !== 'system').map(m => ({
        role: m.role === 'USER' ? 'user' : 'assistant',
        content: m.content
      })),
      system: this.config.prompts.systemMessage,
    };

    const command = new InvokeModelCommand({
      modelId: awsBedrock.modelId,
      contentType: 'application/json',
      body: JSON.stringify(requestBody),
    });

    try {
      const response = await client.send(command);
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      
      return {
        content: responseBody.content[0]?.text || 'No response generated',
        usage: responseBody.usage ? {
          promptTokens: responseBody.usage.input_tokens,
          completionTokens: responseBody.usage.output_tokens,
          totalTokens: responseBody.usage.input_tokens + responseBody.usage.output_tokens,
        } : undefined,
        model: awsBedrock.modelId,
      };
    } catch (error) {
      throw new Error(`AWS Bedrock error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate response using built-in DeweyDex logic (fallback)
   */
  private async generateDeweyResponse(request: LLMRequest): Promise<LLMResponse> {
    // Simple rule-based responses for fallback
    const query = request.userQuery.toLowerCase();
    
    let response = "I'm DeweyDex, your library assistant! ";
    
    if (query.includes('recommend') || query.includes('suggest')) {
      response += "I'd be happy to recommend some books! What genres or topics interest you?";
    } else if (query.includes('search') || query.includes('find')) {
      response += "I can help you search our catalog. What specific book or topic are you looking for?";
    } else if (query.includes('author')) {
      response += "I can help you find books by specific authors. Which author interests you?";
    } else {
      response += "How can I help you discover your next great read today?";
    }

    // Include catalog context if available
    if (request.catalogContext && request.catalogContext.length > 0) {
      response += `\n\nI found ${request.catalogContext.length} relevant items in our catalog that might interest you.`;
    }

    return {
      content: response,
      model: 'dewey-builtin',
    };
  }

  /**
   * Generate response using CopilotStudio (placeholder)
   */
  private async generateCopilotResponse(request: LLMRequest): Promise<LLMResponse> {
    // This would integrate with your existing CopilotStudio logic
    return {
      content: "CopilotStudio integration - this would connect to your existing CopilotStudio bot.",
      model: 'copilot-studio',
    };
  }

  /**
   * Build message history for LLM context
   */
  private buildMessageHistory(request: LLMRequest): Array<{role: string, content: string}> {
    const messages: Array<{role: string, content: string}> = [];
    
    // Add system message
    messages.push({
      role: 'system',
      content: this.buildSystemPrompt(request),
    });

    // Add conversation history (limited by config)
    const recentMessages = request.messages.slice(-this.config.settings.maxConversationHistory);
    
    for (const msg of recentMessages) {
      messages.push({
        role: msg.role === 'USER' ? 'user' : 'assistant',
        content: msg.content,
      });
    }

    return messages;
  }

  /**
   * Build comprehensive system prompt
   */
  private buildSystemPrompt(request: LLMRequest): string {
    let systemPrompt = this.config.prompts.systemMessage;
    
    // Add personality
    systemPrompt += `\n\n${this.config.prompts.assistantPersonality}`;
    
    // Add context instructions
    systemPrompt += `\n\n${this.config.prompts.contextInstructions}`;
    
    // Add library context
    systemPrompt += `\n\n${this.config.prompts.libraryContext}`;
    
    // Add catalog context if available and enabled
    if (this.config.settings.includeBookContext && request.catalogContext && request.catalogContext.length > 0) {
      systemPrompt += `\n\nCurrent catalog search results for context:\n`;
      request.catalogContext.forEach((item, index) => {
        systemPrompt += `${index + 1}. "${item.title}" by ${item.author} (${item.genre}) - ${item.description}\n`;
      });
    }
    
    return systemPrompt;
  }

  /**
   * Build Claude-specific prompt format
   */
  private buildClaudePrompt(messages: Array<{role: string, content: string}>): string {
    let prompt = '';
    
    for (const message of messages) {
      if (message.role === 'system') {
        prompt += `${message.content}\n\n`;
      } else if (message.role === 'user') {
        prompt += `Human: ${message.content}\n\n`;
      } else {
        prompt += `Assistant: ${message.content}\n\n`;
      }
    }
    
    prompt += 'Assistant: ';
    return prompt;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<LLMProviderConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current provider
   */
  getCurrentProvider(): string {
    return this.config.provider;
  }

  /**
   * Test provider connection
   */
  async testConnection(): Promise<{ success: boolean; error?: string; details?: any }> {
    try {
      const testRequest: LLMRequest = {
        messages: [],
        userQuery: 'Hello, this is a connection test.',
      };

      const response = await this.generateResponse(testRequest);
      
      return {
        success: true,
        details: {
          provider: this.config.provider,
          model: response.model,
          usage: response.usage,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        details: {
          provider: this.config.provider,
        },
      };
    }
  }
}