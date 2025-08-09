import { ChatProviderConfig } from "../services/ChatProviderService";

/**
 * Chat configuration
 * Modify this file to change chat providers and settings
 */
export const chatConfig: ChatProviderConfig = {
  // Chat provider options:
  // - 'dewey': Built-in DeweyDex bot (rule-based)
  // - 'copilot': Microsoft CopilotStudio integration
  // - 'azure-openai': Azure OpenAI models (GPT-4, etc.)
  // - 'aws-bedrock': AWS Bedrock models (Claude, etc.)
  provider: "aws-bedrock",

  // Backend LLM service endpoint (for azure-openai and aws-bedrock)
  llmEndpoint: "http://localhost:3001/api/llm",

  // CopilotStudio configuration (only used when provider is 'copilot')
  copilotEndpoint:
    "https://52629c844c4ce300a422c327e5266ae.3.environment.api.gov.powerplatform.microsoft.us/copilotstudio/dataverse-backed/authenticated/bots/cr8fe_goodreadAgentTest/conversations?api-version=2022-03-01-preview",

  // CopilotStudio authentication token (optional for public bots)
  copilotToken: undefined,
};

/**
 * Instructions for CopilotStudio Public Bot:
 *
 * 🌐 PUBLIC BOT CONFIGURATION
 * This CopilotStudio bot is configured as public and authenticated.
 * The connection string URL contains all necessary authentication.
 *
 * Current setup:
 * - provider: 'copilot' (using CopilotStudio)
 * - copilotEndpoint: Your bot's connection string URL
 * - copilotToken: undefined (not needed for public bots)
 *
 * The connection string format:
 * https://{environment}.environment.api.gov.powerplatform.microsoft.us/copilotstudio/dataverse-backed/authenticated/bots/{bot-id}/conversations?api-version=2022-03-01-preview
 *
 * If you get 401 errors, the bot might not be properly configured as public
 * or there might be CORS restrictions.
 */
