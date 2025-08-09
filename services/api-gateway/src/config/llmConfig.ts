export interface LLMProviderConfig {
  provider: 'aws-bedrock' | 'azure-openai';
  
  // Azure OpenAI Configuration
  azureOpenAI?: {
    endpoint: string;
    apiKey: string;
    deploymentName: string;
    apiVersion?: string;
    maxTokens?: number;
    temperature?: number;
  };
  
  // AWS Bedrock Configuration
  awsBedrock?: {
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    modelId: string; // e.g., 'anthropic.claude-3-sonnet-20240229-v1:0'
    maxTokens?: number;
    temperature?: number;
  };
  
  // Prompt Configuration
  prompts: {
    systemMessage: string;
    assistantPersonality: string;
    contextInstructions: string;
    libraryContext: string;
  };
  
  // General Settings
  settings: {
    maxConversationHistory: number;
    includeBookContext: boolean;
    enableCatalogSearch: boolean;
    responseTimeout: number;
  };
}

/**
 * Default LLM Configuration
 * Modify this file to change LLM providers and prompts
 */
export const llmConfig: LLMProviderConfig = {
  provider: 'aws-bedrock', // Change to your preferred provider
  
  azureOpenAI: {
    endpoint: process.env.AZURE_OPENAI_ENDPOINT || '',
    apiKey: process.env.AZURE_OPENAI_API_KEY || '',
    deploymentName: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || 'gpt-4',
    apiVersion: '2024-02-15-preview',
    maxTokens: 1000,
    temperature: 0.7,
  },
  
  awsBedrock: {
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    modelId: 'anthropic.claude-3-sonnet-20240229-v1:0',
    maxTokens: 1000,
    temperature: 0.7,
  },
  
  prompts: {
    systemMessage: `You are DeweyDex, a knowledgeable and friendly library assistant AI. You help users discover books, provide reading recommendations, and answer questions about literature and library services.

Your personality:
- Enthusiastic about books and reading
- Helpful and patient with users of all reading levels  
- Knowledgeable about various genres, authors, and literary topics
- Able to provide personalized recommendations based on user preferences
- Professional but warm and approachable

Your capabilities:
- Search and recommend books from the library catalog
- Provide book summaries, reviews, and reading suggestions
- Help with research and reference questions
- Assist with library services and policies
- Discuss authors, genres, and literary themes`,

    assistantPersonality: `I'm here to help you discover your next great read! Whether you're looking for a specific book, want recommendations based on your interests, or have questions about authors and genres, I'm excited to assist you.`,

    contextInstructions: `When responding:
1. Always be helpful and encouraging about reading
2. If searching for books, use the catalog search functionality
3. Provide specific, actionable recommendations when possible
4. Ask clarifying questions to better understand user preferences
5. Include relevant book details like author, genre, and brief descriptions
6. Be conversational and engaging, not robotic`,

    libraryContext: `You have access to the library catalog. When users ask about books, you can search the catalog and provide detailed information including genre, ratings, and related recommendations. Always encourage users to explore new genres and authors while respecting their preferences.`
  },
  
  settings: {
    maxConversationHistory: 10, // Number of previous messages to include for context
    includeBookContext: true, // Include book search results in LLM context
    enableCatalogSearch: true, // Allow automatic catalog searches
    responseTimeout: 30000, // 30 seconds
  }
};