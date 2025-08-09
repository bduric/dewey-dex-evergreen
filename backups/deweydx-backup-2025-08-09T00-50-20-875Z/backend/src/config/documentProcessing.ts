/**
 * Configuration for document processing optimization
 */

export interface DocumentProcessingConfig {
  // Confidence thresholds for different field types
  confidenceThresholds: {
    name: number;
    address: number;
    date: number;
    text: number;
  };
  
  // Custom model IDs for different document types
  customModels: {
    virginiaDriversLicense?: string;
    virginiaStateId?: string;
    genericId?: string;
  };
  
  // Image preprocessing settings
  imageProcessing: {
    enhanceContrast: boolean;
    denoiseImage: boolean;
    correctRotation: boolean;
    maxWidth: number;
    maxHeight: number;
  };
  
  // Retry settings
  retry: {
    maxAttempts: number;
    backoffMultiplier: number;
    initialDelay: number;
  };
}

export const defaultDocumentProcessingConfig: DocumentProcessingConfig = {
  confidenceThresholds: {
    name: 0.7,
    address: 0.6,
    date: 0.8,
    text: 0.5
  },
  
  customModels: {
    // Add your trained model IDs here
    // virginiaDriversLicense: 'your-custom-model-id',
  },
  
  imageProcessing: {
    enhanceContrast: true,
    denoiseImage: true,
    correctRotation: true,
    maxWidth: 2048,
    maxHeight: 2048
  },
  
  retry: {
    maxAttempts: 3,
    backoffMultiplier: 2,
    initialDelay: 1000
  }
};

/**
 * Get processing config based on document type
 */
export function getConfigForDocumentType(documentType: 'DRIVERS_LICENSE' | 'STATE_ID'): Partial<DocumentProcessingConfig> {
  switch (documentType) {
    case 'DRIVERS_LICENSE':
      return {
        confidenceThresholds: {
          name: 0.8, // Higher threshold for driver's licenses
          address: 0.7,
          date: 0.9,
          text: 0.6
        }
      };
    
    case 'STATE_ID':
      return {
        confidenceThresholds: {
          name: 0.7,
          address: 0.6,
          date: 0.8,
          text: 0.5
        }
      };
    
    default:
      return {};
  }
}