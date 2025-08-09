import { DocumentModelAdministrationClient, AzureKeyCredential } from '@azure/ai-form-recognizer';
import { logger } from '../utils/logger';

/**
 * Service for training custom Azure Document Intelligence models
 * for specific ID document formats
 */
export class CustomModelTrainingService {
  private adminClient: DocumentModelAdministrationClient;

  constructor() {
    const endpoint = process.env.AZURE_FORM_RECOGNIZER_ENDPOINT;
    const apiKey = process.env.AZURE_FORM_RECOGNIZER_API_KEY;

    if (!endpoint || !apiKey) {
      throw new Error('Azure Form Recognizer credentials not configured');
    }

    this.adminClient = new DocumentModelAdministrationClient(
      endpoint,
      new AzureKeyCredential(apiKey)
    );
  }

  /**
   * Train a custom model for Virginia Beach ID documents
   */
  async trainCustomModel(trainingDataUrl: string, modelName: string): Promise<string> {
    try {
      logger.info('Starting custom model training', { modelName, trainingDataUrl });

      // Start training with labeled data
      const poller = await this.adminClient.beginBuildDocumentModel(
        modelName,
        trainingDataUrl,
        {
          description: `Custom model for ${modelName} ID documents`,
          tags: {
            version: '1.0',
            type: 'id-document',
            region: 'virginia-beach'
          }
        }
      );

      const model = await poller.pollUntilDone();

      logger.info('Custom model training completed', {
        modelId: model.modelId,
        status: model.status,
        createdOn: model.createdOn
      });

      return model.modelId;

    } catch (error) {
      logger.error('Custom model training failed:', error);
      throw error;
    }
  }

  /**
   * List all custom models
   */
  async listCustomModels(): Promise<any[]> {
    try {
      const models = [];
      for await (const model of this.adminClient.listDocumentModels()) {
        if (!model.modelId.startsWith('prebuilt-')) {
          models.push({
            modelId: model.modelId,
            description: model.description,
            createdOn: model.createdOn,
            tags: model.tags
          });
        }
      }
      return models;
    } catch (error) {
      logger.error('Failed to list custom models:', error);
      return [];
    }
  }
}