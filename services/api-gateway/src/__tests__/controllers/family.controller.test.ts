import { Request, Response } from 'express';
import { FamilyController } from '../../controllers/FamilyController';
import { ServiceContainer } from '../../services/ServiceContainer';
import { ApiError } from '../../utils/ApiError';

// Mock dependencies
jest.mock('../../services/ServiceContainer');

describe('FamilyController', () => {
  let familyController: FamilyController;
  let mockFamilyService: any;
  let mockServiceContainer: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let responseJson: jest.Mock;
  let responseStatus: jest.Mock;

  beforeEach(() => {
    // Create mock family service
    mockFamilyService = {
      linkMinorAccount: jest.fn(),
      getLinkedAccounts: jest.fn(),
      getFamilyActivity: jest.fn(),
      unlinkMinorAccount: jest.fn()
    };
    
    // Mock ServiceContainer
    mockServiceContainer = {
      getFamilyService: jest.fn().mockReturnValue(mockFamilyService)
    };
    
    (ServiceContainer.getInstance as jest.Mock).mockReturnValue(mockServiceContainer);
    
    // Create mock request and response
    responseJson = jest.fn().mockReturnThis();
    responseStatus = jest.fn().mockReturnValue({ json: responseJson });
    
    mockRequest = {
      user: { id: 'user123' },
      body: {},
      params: {}
    };
    
    mockResponse = {
      status: responseStatus,
      json: responseJson
    };
    
    // Create controller instance
    familyController = new FamilyController();
  });

  describe('linkMinorAccount', () => {
    it('should require authentication', async () => {
      // Setup
      mockRequest.user = undefined;
      
      // Execute
      await familyController.linkMinorAccount(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(responseStatus).toHaveBeenCalledWith(401);
      expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.objectContaining({
          code: 'UNAUTHORIZED'
        })
      }));
    });
    
    it('should require minorLibraryCardId', async () => {
      // Setup
      mockRequest.body = {};
      
      // Execute
      await familyController.linkMinorAccount(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(responseStatus).toHaveBeenCalledWith(400);
      expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR'
        })
      }));
    });
    
    it('should call family service and return result', async () => {
      // Setup
      const minorLibraryCardId = 'ABC-123456';
      mockRequest.body = { minorLibraryCardId };
      
      const linkResult = {
        success: true,
        parentUserId: 'user123',
        minorUserId: 'minor456',
        minorLibraryCardId
      };
      
      mockFamilyService.linkMinorAccount.mockResolvedValue(linkResult);
      
      // Execute
      await familyController.linkMinorAccount(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(mockFamilyService.linkMinorAccount).toHaveBeenCalledWith('user123', minorLibraryCardId);
      expect(responseStatus).toHaveBeenCalledWith(200);
      expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
        data: linkResult
      }));
    });
    
    it('should handle service errors', async () => {
      // Setup
      const minorLibraryCardId = 'ABC-123456';
      mockRequest.body = { minorLibraryCardId };
      
      mockFamilyService.linkMinorAccount.mockRejectedValue(
        new ApiError('LINK_ERROR', 'Failed to link account', 500)
      );
      
      // Execute
      await familyController.linkMinorAccount(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(responseStatus).toHaveBeenCalledWith(500);
      expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.objectContaining({
          code: 'LINK_ERROR'
        })
      }));
    });
  });

  describe('getLinkedAccounts', () => {
    it('should require authentication', async () => {
      // Setup
      mockRequest.user = undefined;
      
      // Execute
      await familyController.getLinkedAccounts(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(responseStatus).toHaveBeenCalledWith(401);
    });
    
    it('should call family service and return accounts', async () => {
      // Setup
      const linkedAccounts = [
        { id: 'minor1', name: 'Minor One' },
        { id: 'minor2', name: 'Minor Two' }
      ];
      
      mockFamilyService.getLinkedAccounts.mockResolvedValue(linkedAccounts);
      
      // Execute
      await familyController.getLinkedAccounts(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(mockFamilyService.getLinkedAccounts).toHaveBeenCalledWith('user123');
      expect(responseStatus).toHaveBeenCalledWith(200);
      expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
        data: linkedAccounts
      }));
    });
  });

  describe('unlinkMinorAccount', () => {
    it('should require authentication', async () => {
      // Setup
      mockRequest.user = undefined;
      
      // Execute
      await familyController.unlinkMinorAccount(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(responseStatus).toHaveBeenCalledWith(401);
    });
    
    it('should require minorId', async () => {
      // Setup
      mockRequest.params = {};
      
      // Execute
      await familyController.unlinkMinorAccount(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(responseStatus).toHaveBeenCalledWith(400);
    });
    
    it('should call family service and return success', async () => {
      // Setup
      const minorId = 'minor456';
      mockRequest.params = { minorId };
      
      mockFamilyService.unlinkMinorAccount.mockResolvedValue(true);
      
      // Execute
      await familyController.unlinkMinorAccount(mockRequest as Request, mockResponse as Response);
      
      // Assert
      expect(mockFamilyService.unlinkMinorAccount).toHaveBeenCalledWith('user123', minorId);
      expect(responseStatus).toHaveBeenCalledWith(200);
      expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
        data: { success: true }
      }));
    });
  });
});