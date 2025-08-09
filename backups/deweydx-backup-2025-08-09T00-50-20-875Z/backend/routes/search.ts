import express from "express";
import { askAzureOpenAI } from "../services/azureOpenAi";
import { askAwsBedrock } from "../services/awsBedrock";
import { llmConfig } from "../src/config/llmConfig";

const router = express.Router();

router.post("/conversation", async (req, res) => {
  const { message, sessionId } = req.body;
  try {
    let aiResponse;
    if (llmConfig.provider === "azure-openai") {
      aiResponse = await askAzureOpenAI(message, sessionId);
    } else if (llmConfig.provider === "aws-bedrock") {
      aiResponse = await askAwsBedrock(message, sessionId);
    } else {
      throw new Error("Unsupported LLM provider");
    }
    // Always return a valid JSON object
    res.status(200).json({
      data: {
        reply: aiResponse.reply,
        sessionId: aiResponse.sessionId,
      },
    });
  } catch (error: any) {
    console.error("LLM error:", error);
    res
      .status(500)
      .json({
        error: "Failed to get response from LLM",
        details: error.message,
      });
  }
});

export default router;
