import React, { useState, useEffect } from 'react';
import { ChatProvider } from '../../services/ChatProviderService';

interface LLMConfig {
  provider: ChatProvider;
  prompts: {
    systemMessage: string;
    assistantPersonality: string;
    contextInstructions: string;
    libraryContext: string;
  };
  settings: {
    maxConversationHistory: number;
    includeBookContext: boolean;
    enableCatalogSearch: boolean;
    responseTimeout: number;
  };
  availableProviders: ChatProvider[];
}

interface LLMConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigUpdate: (provider: ChatProvider) => void;
}

export const LLMConfigModal: React.FC<LLMConfigModalProps> = ({
  isOpen,
  onClose,
  onConfigUpdate,
}) => {
  const [config, setConfig] = useState<LLMConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'provider' | 'prompts' | 'settings'>('provider');

  useEffect(() => {
    if (isOpen) {
      loadConfig();
    }
  }, [isOpen]);

  const loadConfig = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('http://localhost:3001/api/llm/config');
      if (!response.ok) {
        throw new Error('Failed to load configuration');
      }
      
      const data = await response.json();
      setConfig(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async () => {
    if (!config) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('http://localhost:3001/api/llm/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider: config.provider,
          prompts: config.prompts,
          settings: config.settings,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to save configuration');
      }
      
      onConfigUpdate(config.provider);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const testConnection = async () => {
    setLoading(true);
    setTestResult(null);
    
    try {
      const response = await fetch('http://localhost:3001/api/llm/test', {
        method: 'POST',
      });
      
      const result = await response.json();
      setTestResult(result);
    } catch (err) {
      setTestResult({
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setLoading(false);
    }
  };

  const updateConfig = (updates: Partial<LLMConfig>) => {
    if (config) {
      setConfig({ ...config, ...updates });
    }
  };

  const updatePrompts = (promptUpdates: Partial<LLMConfig['prompts']>) => {
    if (config) {
      setConfig({
        ...config,
        prompts: { ...config.prompts, ...promptUpdates },
      });
    }
  };

  const updateSettings = (settingUpdates: Partial<LLMConfig['settings']>) => {
    if (config) {
      setConfig({
        ...config,
        settings: { ...config.settings, ...settingUpdates },
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold">LLM Configuration</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        </div>

        {loading && (
          <div className="p-6 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-2 text-gray-600">Loading...</p>
          </div>
        )}

        {error && (
          <div className="p-6 bg-red-50 border-l-4 border-red-400">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {config && !loading && (
          <div className="flex h-[600px]">
            {/* Sidebar */}
            <div className="w-48 bg-gray-50 border-r">
              <nav className="p-4 space-y-2">
                <button
                  onClick={() => setActiveTab('provider')}
                  className={`w-full text-left px-3 py-2 rounded ${
                    activeTab === 'provider'
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  Provider
                </button>
                <button
                  onClick={() => setActiveTab('prompts')}
                  className={`w-full text-left px-3 py-2 rounded ${
                    activeTab === 'prompts'
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  Prompts
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`w-full text-left px-3 py-2 rounded ${
                    activeTab === 'settings'
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  Settings
                </button>
              </nav>
            </div>

            {/* Content */}
            <div className="flex-1 p-6 overflow-y-auto">
              {activeTab === 'provider' && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      LLM Provider
                    </label>
                    <select
                      value={config.provider}
                      onChange={(e) => updateConfig({ provider: e.target.value as ChatProvider })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                    >
                      {config.availableProviders.map((provider) => (
                        <option key={provider} value={provider}>
                          {provider === 'azure-openai' && 'Azure OpenAI (GPT-4, etc.)'}
                          {provider === 'aws-bedrock' && 'AWS Bedrock (Claude, etc.)'}
                          {provider === 'dewey' && 'DeweyDex Built-in'}
                          {provider === 'copilot' && 'Microsoft CopilotStudio'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-blue-50 p-4 rounded-md">
                    <h3 className="font-medium text-blue-900 mb-2">Provider Information</h3>
                    <div className="text-sm text-blue-800">
                      {config.provider === 'azure-openai' && (
                        <div>
                          <p><strong>Azure OpenAI:</strong> Uses your Azure AI Foundry deployed models</p>
                          <p className="mt-1">Configure in backend/.env:</p>
                          <ul className="list-disc list-inside mt-1 space-y-1">
                            <li>AZURE_OPENAI_ENDPOINT</li>
                            <li>AZURE_OPENAI_API_KEY</li>
                            <li>AZURE_OPENAI_DEPLOYMENT_NAME</li>
                          </ul>
                        </div>
                      )}
                      {config.provider === 'aws-bedrock' && (
                        <div>
                          <p><strong>AWS Bedrock:</strong> Uses AWS Bedrock foundation models</p>
                          <p className="mt-1">Configure in backend/.env:</p>
                          <ul className="list-disc list-inside mt-1 space-y-1">
                            <li>AWS_REGION</li>
                            <li>AWS_ACCESS_KEY_ID</li>
                            <li>AWS_SECRET_ACCESS_KEY</li>
                          </ul>
                        </div>
                      )}
                      {config.provider === 'dewey' && (
                        <p><strong>DeweyDex Built-in:</strong> Simple rule-based responses, no external API required</p>
                      )}
                      {config.provider === 'copilot' && (
                        <p><strong>CopilotStudio:</strong> Uses your existing CopilotStudio bot integration</p>
                      )}
                    </div>
                  </div>

                  <div className="flex space-x-4">
                    <button
                      onClick={testConnection}
                      disabled={loading}
                      className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                    >
                      Test Connection
                    </button>
                  </div>

                  {testResult && (
                    <div className={`p-4 rounded-md ${testResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                      <h4 className={`font-medium ${testResult.success ? 'text-green-800' : 'text-red-800'}`}>
                        {testResult.success ? 'Connection Successful' : 'Connection Failed'}
                      </h4>
                      {testResult.success && testResult.details && (
                        <div className="mt-2 text-sm text-green-700">
                          <p>Provider: {testResult.details.provider}</p>
                          {testResult.details.model && <p>Model: {testResult.details.model}</p>}
                        </div>
                      )}
                      {!testResult.success && (
                        <p className="mt-2 text-sm text-red-700">{testResult.error}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'prompts' && (
                <div className="space-y-6 text-black">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      System Message
                    </label>
                    <textarea
                      value={config.prompts.systemMessage}
                      onChange={(e) => updatePrompts({ systemMessage: e.target.value })}
                      rows={6}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Define the AI's role and behavior..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Assistant Personality
                    </label>
                    <textarea
                      value={config.prompts.assistantPersonality}
                      onChange={(e) => updatePrompts({ assistantPersonality: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="How the assistant introduces itself..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Context Instructions
                    </label>
                    <textarea
                      value={config.prompts.contextInstructions}
                      onChange={(e) => updatePrompts({ contextInstructions: e.target.value })}
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Instructions for how to respond..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Library Context
                    </label>
                    <textarea
                      value={config.prompts.libraryContext}
                      onChange={(e) => updatePrompts({ libraryContext: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Information about the library system..."
                    />
                  </div>
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="space-y-6 text-black">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Max Conversation History
                    </label>
                    <input
                      type="number"
                      value={config.settings.maxConversationHistory}
                      onChange={(e) => updateSettings({ maxConversationHistory: parseInt(e.target.value) })}
                      min="1"
                      max="50"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-sm text-gray-500 mt-1">Number of previous messages to include for context</p>
                  </div>

                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={config.settings.includeBookContext}
                        onChange={(e) => updateSettings({ includeBookContext: e.target.checked })}
                        className="mr-2"
                      />
                      <span className="text-sm font-medium text-gray-700">Include Book Context</span>
                    </label>
                    <p className="text-sm text-gray-500 mt-1">Include search results in LLM context</p>
                  </div>

                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={config.settings.enableCatalogSearch}
                        onChange={(e) => updateSettings({ enableCatalogSearch: e.target.checked })}
                        className="mr-2"
                      />
                      <span className="text-sm font-medium text-gray-700">Enable Catalog Search</span>
                    </label>
                    <p className="text-sm text-gray-500 mt-1">Automatically search catalog for relevant books</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Response Timeout (ms)
                    </label>
                    <input
                      type="number"
                      value={config.settings.responseTimeout}
                      onChange={(e) => updateSettings({ responseTimeout: parseInt(e.target.value) })}
                      min="5000"
                      max="120000"
                      step="1000"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-sm text-gray-500 mt-1">Maximum time to wait for LLM response</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end space-x-4 p-6 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 border border-gray-300 rounded hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={saveConfig}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
};