import axios from 'axios';

const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
const apiKey = process.env.AZURE_OPENAI_API_KEY;
const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_NAME;
const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2024-12-01-preview';

export async function askAzureOpenAI(message: string, sessionId?: string) {
  const url = `${endpoint}openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`;
  const headers = {
    'api-key': apiKey,
    'Content-Type': 'application/json'
  };

  const data = {
    messages: [
      { role: 'user', content: message }
    ],
    max_tokens: 256,
    temperature: 0.7
  };

  try {
    const response = await axios.post(url, data, { headers });
    const reply = response.data.choices?.[0]?.message?.content || '';
    return {
      reply,
      sessionId: sessionId || null
    };
  } catch (error: any) {
    throw new Error(error.response?.data?.error?.message || error.message);
  }
}
