import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { llmConfig } from "../src/config/llmConfig";

export async function askAwsBedrock(message: string, sessionId?: string) {
  const client = new BedrockRuntimeClient({
    region: llmConfig.awsBedrock?.region,
    credentials: {
      accessKeyId: llmConfig.awsBedrock?.accessKeyId || "",
      secretAccessKey: llmConfig.awsBedrock?.secretAccessKey || "",
    },
  });

  // Claude 3 Messages API: only "user" and "assistant" roles allowed
  const messages = [{ role: "user", content: message }];

  const input = {
    modelId: llmConfig.awsBedrock?.modelId,
    contentType: "application/json",
    accept: "application/json",
    body: JSON.stringify({
      anthropic_version: "bedrock-2023-05-31",
      system: llmConfig.prompts.systemMessage, // Add system prompt here
      messages,
      max_tokens: llmConfig.awsBedrock?.maxTokens || 256,
      temperature: llmConfig.awsBedrock?.temperature || 0.7,
    }),
  };

  try {
    const command = new InvokeModelCommand(input);
    const response = await client.send(command);
    const decodedBody = new TextDecoder().decode(response.body);
    const responseBody = JSON.parse(decodedBody);
    // Claude 3: reply is in responseBody.content[0].text
    let reply = "";
    if (Array.isArray(responseBody.content) && responseBody.content[0]?.text) {
      reply = responseBody.content[0].text;
    } else {
      console.warn("Claude 3 response missing text:", responseBody);
      reply = "[No response from Claude 3]";
    }
    console.log("Claude 3 reply:", reply); // Log outgoing reply
    return {
      reply,
      sessionId: sessionId || null,
    };
  } catch (error: any) {
    console.error("Bedrock error:", error);
    if (error.$response) {
      console.error("Bedrock response:", error.$response);
    }
    throw new Error(error.message);
  }
}
