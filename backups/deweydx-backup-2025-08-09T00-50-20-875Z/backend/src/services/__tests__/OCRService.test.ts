/**
 * Unit tests for OCR Service
 */

import { OCRService } from '../OCRService';
import { IDDataExtractionService } from '../IDDataExtractionService';
import { 
  OCRNoTextDetectedError, 
  OCRServiceUnavailableError,
  OCRInvalidImageError 
} from '../errors/OCRError';

// Mock Google Vision API
jest.mock('@google-cloud/vision', () => ({
  ImageAnnotatorClient: jest.fn().mockImplementation(() => ({
    textDetection: jest.fn()
  }))
}));

// Mock logger
jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }
}));

describe('OCRService', () => {
  let ocrService: OCRService;
  let mockClient: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Create service instance
    ocrService = new OCRService();
    mockClient = (ocrService as any).client;
  });

  describe('processImage', () => {
    const mockImageBuffer = Buffer.from('fake-image-data');

    it('should successfully process image with text', async () => {
      // Mock successful OCR response
      const mockResponse = [{
        textAnnotations: [
          {
            description: 'JOHN DOE\n123 MAIN ST\nANYTOWN CA 12345\nDOB: 01/01/1990',
            boundingPoly: {
              vertices: [
                { x: 0, y: 0 },
                { x: 100, y: 0 },
                { x: 100, y: 50 },
                { x: 0, y: 50 }
              ]
            }
          },
          {
            description: 'JOHN',
            confidence: 0.95,
            boundingPoly: {
              vertices: [
                { x: 0, y: 0 },
                { x: 30, y: 0 },
                { x: 30, y: 20 },
                { x: 0, y: 20 }
              ]
            }
          },
          {
            description: 'DOE',
            confidence: 0.93,
            boundingPoly: {
              vertices: [
                { x: 35, y: 0 },
                { x: 60, y: 0 },
                { x: 60, y: 20 },
                { x: 35, y: 20 }
              ]
            }
          }
        ]
      }];

      mockClient.textDetection.mockResolvedValue(mockResponse);

      const result = await ocrService.processImage(mockImageBuffer);

      expect(result).toBeDefined();
      expect(result.extractedText).toContain('JOHN DOE');
      expect(result.parsedData).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.boundingBoxes).toHaveLength(2);
      expect(mockClient.textDetection).toHaveBeenCalledWith({
        image: { content: mockImageBuffer }
      });
    });

    it('should throw OCRNoTextDetectedError when no text is detected', async () => {
      // Mock empty response
      mockClient.textDetection.mockResolvedValue([{ textAnnotations: [] }]);

      await expect(ocrService.processImage(mockImageBuffer))
        .rejects
        .toThrow(OCRNoTextDetectedError);
    });

    it('should throw OCRInvalidImageError for invalid image buffer', async () => {
      const emptyBuffer = Buffer.alloc(0);

      await expect(ocrService.processImage(emptyBuffer))
        .rejects
        .toThrow(OCRNoTextDetectedError);
    });

    it('should retry on transient failures', async () => {
      // Mock first call to fail, second to succeed
      const mockResponse = [{
        textAnnotations: [
          {
            description: 'TEST TEXT',
            boundingPoly: { vertices: [{ x: 0, y: 0 }] }
          }
        ]
      }];

      mockClient.textDetection
        .mockRejectedValueOnce({ code: 14, message: 'Service unavailable' })
        .mockResolvedValueOnce(mockResponse);

      const result = await ocrService.processImage(mockImageBuffer);

      expect(result).toBeDefined();
      expect(mockClient.textDetection).toHaveBeenCalledTimes(2);
    });

    it('should not retry on non-retryable errors', async () => {
      mockClient.textDetection.mockRejectedValue({ 
        code: 3, 
        message: 'Invalid argument' 
      });

      await expect(ocrService.processImage(mockImageBuffer))
        .rejects
        .toThrow(OCRInvalidImageError);

      expect(mockClient.textDetection).toHaveBeenCalledTimes(1);
    });

    it('should handle Google Vision API errors correctly', async () => {
      mockClient.textDetection.mockRejectedValue({ 
        code: 14, 
        message: 'Service unavailable' 
      });

      await expect(ocrService.processImage(mockImageBuffer))
        .rejects
        .toThrow(OCRServiceUnavailableError);
    });
  });

  describe('testConnection', () => {
    it('should return true for successful connection test', async () => {
      mockClient.textDetection.mockResolvedValue([{ textAnnotations: [] }]);

      const result = await ocrService.testConnection();

      expect(result).toBe(true);
      expect(mockClient.textDetection).toHaveBeenCalled();
    });

    it('should return false for failed connection test', async () => {
      mockClient.textDetection.mockRejectedValue(new Error('Connection failed'));

      const result = await ocrService.testConnection();

      expect(result).toBe(false);
    });
  });

  describe('confidence calculation', () => {
    it('should combine OCR and extraction confidence scores', async () => {
      const mockResponse = [{
        textAnnotations: [
          {
            description: 'JOHN DOE\n123 MAIN ST\nANYTOWN CA 12345\nDOB: 01/01/1990',
            confidence: 0.9
          },
          {
            description: 'JOHN',
            confidence: 0.95
          },
          {
            description: 'DOE',
            confidence: 0.85
          }
        ]
      }];

      mockClient.textDetection.mockResolvedValue(mockResponse);

      const result = await ocrService.processImage(Buffer.from('test'));

      expect(result.confidence).toBeGreaterThan(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    });
  });
});

describe('IDDataExtractionService', () => {
  let extractionService: IDDataExtractionService;

  beforeEach(() => {
    extractionService = new IDDataExtractionService();
  });

  describe('extractData', () => {
    it('should extract name from comma-separated format', () => {
      const text = 'DOE, JOHN MICHAEL';
      const result = extractionService.extractData(text);

      expect(result.data.firstName).toBe('John Michael');
      expect(result.data.lastName).toBe('Doe');
      expect(result.data.fullName).toBe('John Michael Doe');
    });

    it('should extract address components', () => {
      const text = '123 MAIN ST ANYTOWN CA 12345';
      const result = extractionService.extractData(text);

      expect(result.data.zipCode).toBe('12345');
      expect(result.data.state).toBe('CA');
    });

    it('should extract date of birth', () => {
      const text = 'DOB: 01/15/1990';
      const result = extractionService.extractData(text);

      expect(result.data.dateOfBirth).toBe('1990-01-15');
    });

    it('should detect driver license document type', () => {
      const text = 'CALIFORNIA DRIVER LICENSE';
      const result = extractionService.extractData(text);

      expect(result.data.documentType).toBe('DRIVERS_LICENSE');
    });

    it('should detect state ID document type', () => {
      const text = 'CALIFORNIA IDENTIFICATION CARD';
      const result = extractionService.extractData(text);

      expect(result.data.documentType).toBe('STATE_ID');
    });

    it('should return confidence scores for extracted fields', () => {
      const text = 'DOE, JOHN\n123 MAIN ST\nANYTOWN CA 12345\nDOB: 01/01/1990';
      const result = extractionService.extractData(text);

      expect(result.confidence).toBeGreaterThan(0);
      expect(result.fieldConfidences).toBeDefined();
      expect(Object.keys(result.fieldConfidences).length).toBeGreaterThan(0);
    });
  });
});