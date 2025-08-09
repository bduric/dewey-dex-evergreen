import { IDProcessingService } from '../IDProcessingService';
import { OCRService } from '../OCRService';
import { ImageStorageService } from '../ImageStorageService';
import { IDProcessingDatabaseService } from '../IDProcessingDatabaseService';
import { UserDatabaseService } from '../UserDatabaseService';
import { IDDataExtractionService } from '../IDDataExtractionService';
import { ExtractedIDData } from '../../shared/src/types/idProcessing';

// Mock dependencies
jest.mock('../OCRService');
jest.mock('../ImageStorageService');
jest.mock('../IDProcessingDatabaseService');
jest.mock('../UserDatabaseService');
jest.mock('../IDDataExtractionService');

describe('IDProcessingService', () => {
  let idProcessingService: IDProcessingService;
  let mockOCRService: jest.Mocked<OCRService>;
  let mockImageStorageService: jest.Mocked<ImageStorageService>;
  let mockIDProcessingDatabaseService: jest.Mocked<IDProcessingDatabaseService>;
  let mockUserDatabaseService: jest.Mocked<UserDatabaseService>;
  let mockIDDataExtractionService: jest.Mocked<IDDataExtractionService>;

  const mockImageBuffer = Buffer.from('test-image-data');
  const mockFileName = 'test-id.jpg';
  const mockMimeType = 'image/jpeg';
  const mockUserId = 'user-123';

  const mockExtractedData: ExtractedIDData = {
    documentType: 'DRIVERS_LICENSE',
    firstName: 'John',
    lastName: 'Doe',
    fullName: 'John Doe',
    address: '123 Main St',
    city: 'Anytown',
    state: 'CA',
    zipCode: '12345',
    dateOfBirth: '1990-01-01',
    imageUrl: 'https://storage.example.com/image.jpg',
    ocrConfidence: 0.95
  };

  beforeEach(() => {
    mockOCRService = new OCRService() as jest.Mocked<OCRService>;
    mockImageStorageService = new ImageStorageService() as jest.Mocked<ImageStorageService>;
    mockIDProcessingDatabaseService = new IDProcessingDatabaseService() as jest.Mocked<IDProcessingDatabaseService>;
    mockUserDatabaseService = new UserDatabaseService() as jest.Mocked<UserDatabaseService>;
    mockIDDataExtractionService = new IDDataExtractionService() as jest.Mocked<IDDataExtractionService>;

    idProcessingService = new IDProcessingService(
      mockOCRService,
      mockImageStorageService,
      mockIDProcessingDatabaseService,
      mockUserDatabaseService,
      mockIDDataExtractionService
    );

    jest.clearAllMocks();
  });

  describe('processIDImage', () => {
    it('successfully processes ID image and returns extracted data', async () => {
      const mockImageUrl = 'https://storage.example.com/image.jpg';
      const mockOCRText = 'CALIFORNIA DRIVER LICENSE\nJOHN DOE\n123 MAIN ST\nANYTOWN CA 12345\nDOB 01/01/1990';
      const mockProcessingLogId = 'log-123';

      mockImageStorageService.uploadImage.mockResolvedValue(mockImageUrl);
      mockOCRService.processImage.mockResolvedValue({
        extractedText: mockOCRText,
        parsedData: mockExtractedData,
        confidence: 0.95,
        boundingBoxes: []
      });
      mockIDDataExtractionService.extractIDData.mockResolvedValue(mockExtractedData);
      mockIDProcessingDatabaseService.createProcessingLog.mockResolvedValue(mockProcessingLogId);

      const result = await idProcessingService.processIDImage({
        imageBuffer: mockImageBuffer,
        fileName: mockFileName,
        mimeType: mockMimeType,
        userId: mockUserId
      });

      expect(result).toEqual({
        imageId: mockProcessingLogId,
        imageUrl: mockImageUrl,
        extractedData: mockExtractedData,
        ocrRawText: mockOCRText,
        confidence: 0.95,
        processingTimeMs: expect.any(Number)
      });

      expect(mockImageStorageService.uploadImage).toHaveBeenCalledWith(
        mockImageBuffer,
        mockFileName,
        mockMimeType
      );
      expect(mockOCRService.processImage).toHaveBeenCalledWith(mockImageBuffer);
      expect(mockIDDataExtractionService.extractIDData).toHaveBeenCalledWith(mockOCRText);
      expect(mockIDProcessingDatabaseService.createProcessingLog).toHaveBeenCalled();
      expect(mockIDProcessingDatabaseService.updateProcessingLog).toHaveBeenCalledWith(
        mockProcessingLogId,
        {
          status: 'COMPLETED',
          extractedData: mockExtractedData,
          confidenceScore: 0.95,
          ocrRawText: mockOCRText,
          processingTimeMs: expect.any(Number)
        }
      );
    });

    it('handles image storage failure', async () => {
      const storageError = new Error('Storage service unavailable');
      mockImageStorageService.uploadImage.mockRejectedValue(storageError);

      await expect(idProcessingService.processIDImage({
        imageBuffer: mockImageBuffer,
        fileName: mockFileName,
        mimeType: mockMimeType,
        userId: mockUserId
      })).rejects.toThrow('Storage service unavailable');
    });

    it('handles OCR service failure', async () => {
      const mockImageUrl = 'https://storage.example.com/image.jpg';
      const ocrError = new Error('OCR service failed');
      const mockProcessingLogId = 'log-123';

      mockImageStorageService.uploadImage.mockResolvedValue(mockImageUrl);
      mockOCRService.processImage.mockRejectedValue(ocrError);
      mockIDProcessingDatabaseService.createProcessingLog.mockResolvedValue(mockProcessingLogId);

      await expect(idProcessingService.processIDImage({
        imageBuffer: mockImageBuffer,
        fileName: mockFileName,
        mimeType: mockMimeType,
        userId: mockUserId
      })).rejects.toThrow('OCR service failed');

      expect(mockIDProcessingDatabaseService.updateProcessingLog).toHaveBeenCalledWith(
        mockProcessingLogId,
        {
          status: 'FAILED',
          errorMessage: 'OCR service failed',
          processingTimeMs: expect.any(Number)
        }
      );
    });

    it('handles data extraction failure', async () => {
      const mockImageUrl = 'https://storage.example.com/image.jpg';
      const mockOCRText = 'INVALID TEXT FORMAT';
      const extractionError = new Error('Unable to extract ID data');
      const mockProcessingLogId = 'log-123';

      mockImageStorageService.uploadImage.mockResolvedValue(mockImageUrl);
      mockOCRService.processImage.mockResolvedValue({
        extractedText: mockOCRText,
        parsedData: {} as ExtractedIDData,
        confidence: 0.3,
        boundingBoxes: []
      });
      mockIDDataExtractionService.extractIDData.mockRejectedValue(extractionError);
      mockIDProcessingDatabaseService.createProcessingLog.mockResolvedValue(mockProcessingLogId);

      await expect(idProcessingService.processIDImage({
        imageBuffer: mockImageBuffer,
        fileName: mockFileName,
        mimeType: mockMimeType,
        userId: mockUserId
      })).rejects.toThrow('Unable to extract ID data');

      expect(mockIDProcessingDatabaseService.updateProcessingLog).toHaveBeenCalledWith(
        mockProcessingLogId,
        {
          status: 'FAILED',
          errorMessage: 'Unable to extract ID data',
          ocrRawText: mockOCRText,
          processingTimeMs: expect.any(Number)
        }
      );
    });

    it('updates user record when userId is provided', async () => {
      const mockImageUrl = 'https://storage.example.com/image.jpg';
      const mockOCRText = 'CALIFORNIA DRIVER LICENSE\nJOHN DOE\n123 MAIN ST';
      const mockProcessingLogId = 'log-123';

      mockImageStorageService.uploadImage.mockResolvedValue(mockImageUrl);
      mockOCRService.processImage.mockResolvedValue({
        extractedText: mockOCRText,
        parsedData: mockExtractedData,
        confidence: 0.95,
        boundingBoxes: []
      });
      mockIDDataExtractionService.extractIDData.mockResolvedValue(mockExtractedData);
      mockIDProcessingDatabaseService.createProcessingLog.mockResolvedValue(mockProcessingLogId);

      await idProcessingService.processIDImage({
        imageBuffer: mockImageBuffer,
        fileName: mockFileName,
        mimeType: mockMimeType,
        userId: mockUserId
      });

      expect(mockUserDatabaseService.updateUserIDData).toHaveBeenCalledWith(
        mockUserId,
        mockExtractedData,
        mockImageUrl
      );
    });

    it('measures processing time accurately', async () => {
      const mockImageUrl = 'https://storage.example.com/image.jpg';
      const mockOCRText = 'TEST TEXT';
      const mockProcessingLogId = 'log-123';

      mockImageStorageService.uploadImage.mockResolvedValue(mockImageUrl);
      mockOCRService.processImage.mockImplementation(async () => {
        await new Promise(resolve => setTimeout(resolve, 100)); // Simulate processing time
        return {
          extractedText: mockOCRText,
          parsedData: mockExtractedData,
          confidence: 0.95,
          boundingBoxes: []
        };
      });
      mockIDDataExtractionService.extractIDData.mockResolvedValue(mockExtractedData);
      mockIDProcessingDatabaseService.createProcessingLog.mockResolvedValue(mockProcessingLogId);

      const result = await idProcessingService.processIDImage({
        imageBuffer: mockImageBuffer,
        fileName: mockFileName,
        mimeType: mockMimeType,
        userId: mockUserId
      });

      expect(result.processingTimeMs).toBeGreaterThan(90);
      expect(result.processingTimeMs).toBeLessThan(200);
    });
  });

  describe('getProcessingHistory', () => {
    it('retrieves processing history for user', async () => {
      const mockHistory = [
        {
          id: 'log-1',
          userId: mockUserId,
          status: 'COMPLETED',
          createdAt: new Date(),
          confidence: 0.95
        }
      ];

      mockIDProcessingDatabaseService.getProcessingHistory.mockResolvedValue(mockHistory);

      const result = await idProcessingService.getProcessingHistory(mockUserId);

      expect(result).toEqual(mockHistory);
      expect(mockIDProcessingDatabaseService.getProcessingHistory).toHaveBeenCalledWith(mockUserId);
    });
  });
});