import { Request, Response } from 'express';
import { PersonalListController } from '../../controllers/PersonalListController';
import { ServiceContainer } from '../../services/ServiceContainer';
import { ApiError } from '../../utils/ApiError';
import { PersonalListItemWithDetails } from '@shared/types/user';

// Mock the ServiceContainer and UserService
jest.mock('../../services/ServiceContainer', () => {
  const mockUserService = {
    getPersonalList: jest.fn(),
    addToPersonalList: jest.fn(),
    removeFromPersonalList: jest.fn()
  };
  
  return {
    ServiceContainer: {
      getInstance: jest.fn().mockReturnValue({
        getUserService: jest.fn().mockReturnValue(mockUserService)
      })
    }
  };
});

describe('PersonalListController', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: jest.Mock;
  let mockUserService: any;
  
  beforeEach(() => {
    mockRequest = {
      user: { id: 'user_123' },
      body: {},
      params: {}
    };
    
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    
    mockNext = jest.fn();
    
    // Get the mocked user service
    mockUserService = ServiceContainer.getInstance().getUserService();
    
    // Reset all mocks
    jest.clearAllMocks();
  });
  
  describe('getList', () => {
    it('should return user personal list successfully', async () => {
      const mockList = [
        { itemId: 'item_1', addedAt: new Date() },
        { itemId: 'item_2', addedAt: new Date() }
      ];
      
      mockUserService.getPersonalList.mockResolvedValueOnce(mockList);
      
      await PersonalListController.getList(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockUserService.getPersonalList).toHaveBeenCalledWith('user_123');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        data: { items: mockList },
        success: true,
        timestamp: expect.any(String)
      });
    });
    
    it('should call next with error if user is not authenticated', async () => {
      mockRequest.user = undefined;
      
      await PersonalListController.getList(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockUserService.getPersonalList).not.toHaveBeenCalled();
    });
  });
  
  describe('addToList', () => {
    it('should add item to personal list successfully', async () => {
      const itemId = 'item_123';
      mockRequest.body = { itemId };
      
      const mockResult = {
        userId: 'user_123',
        itemId,
        addedAt: new Date()
      };
      
      mockUserService.addToPersonalList.mockResolvedValueOnce(mockResult);
      
      await PersonalListController.addToList(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockUserService.addToPersonalList).toHaveBeenCalledWith('user_123', itemId);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        data: mockResult,
        success: true,
        timestamp: expect.any(String)
      });
    });
    
    it('should call next with error if itemId is missing', async () => {
      mockRequest.body = {};
      
      await PersonalListController.addToList(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockUserService.addToPersonalList).not.toHaveBeenCalled();
    });
  });
  
  describe('removeFromList', () => {
    it('should remove item from personal list successfully', async () => {
      const itemId = 'item_123';
      mockRequest.params = { itemId };
      
      mockUserService.removeFromPersonalList.mockResolvedValueOnce(true);
      
      await PersonalListController.removeFromList(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockUserService.removeFromPersonalList).toHaveBeenCalledWith('user_123', itemId);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        data: null,
        success: true,
        timestamp: expect.any(String)
      });
    });
    
    it('should return 404 if item is not found in list', async () => {
      const itemId = 'nonexistent_item';
      mockRequest.params = { itemId };
      
      mockUserService.removeFromPersonalList.mockResolvedValueOnce(false);
      
      await PersonalListController.removeFromList(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockUserService.removeFromPersonalList).toHaveBeenCalledWith('user_123', itemId);
      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        data: null,
        success: true,
        timestamp: expect.any(String)
      });
    });
    
    it('should call next with error if itemId is missing', async () => {
      mockRequest.params = {};
      
      await PersonalListController.removeFromList(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockUserService.removeFromPersonalList).not.toHaveBeenCalled();
    });
  });
});