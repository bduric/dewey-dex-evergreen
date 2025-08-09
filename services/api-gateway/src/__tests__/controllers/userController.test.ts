import { Request, Response } from 'express';
import { UserController } from '../../controllers/UserController';
import { ServiceContainer } from '../../services/ServiceContainer';
import { ApiError } from '../../utils/ApiError';

// Mock the ServiceContainer and UserService
jest.mock('../../services/ServiceContainer', () => {
  const mockUserService = {
    getUserProfile: jest.fn(),
    updateUserProfile: jest.fn(),
    setUserInterests: jest.fn()
  };
  
  return {
    ServiceContainer: {
      getInstance: jest.fn().mockReturnValue({
        getUserService: jest.fn().mockReturnValue(mockUserService)
      })
    }
  };
});

describe('UserController', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: jest.Mock;
  let mockUserService: any;
  
  beforeEach(() => {
    mockRequest = {
      user: { id: 'user_123' },
      body: {}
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
  
  describe('getProfile', () => {
    it('should return user profile successfully', async () => {
      const mockProfile = {
        id: 'user_123',
        email: 'test@example.com',
        name: 'Test User',
        hashedPassword: 'hashedpassword',
        interests: ['fiction']
      };
      
      mockUserService.getUserProfile.mockResolvedValueOnce(mockProfile);
      
      await UserController.getProfile(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockUserService.getUserProfile).toHaveBeenCalledWith('user_123');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: 'user_123',
          email: 'test@example.com',
          name: 'Test User',
          interests: ['fiction']
        }),
        message: 'User profile retrieved successfully'
      });
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({
            hashedPassword: expect.anything()
          })
        })
      );
    });
    
    it('should call next with error if user is not authenticated', async () => {
      mockRequest.user = undefined;
      
      await UserController.getProfile(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockUserService.getUserProfile).not.toHaveBeenCalled();
    });
    
    it('should call next with error if service throws an error', async () => {
      const error = new Error('Service error');
      mockUserService.getUserProfile.mockRejectedValueOnce(error);
      
      await UserController.getProfile(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });
  
  describe('updateProfile', () => {
    it('should update user profile successfully', async () => {
      const updateData = {
        name: 'Updated Name',
        email: 'updated@example.com'
      };
      
      mockRequest.body = updateData;
      
      const updatedProfile = {
        id: 'user_123',
        email: 'updated@example.com',
        name: 'Updated Name',
        hashedPassword: 'hashedpassword',
        interests: ['fiction']
      };
      
      mockUserService.updateUserProfile.mockResolvedValueOnce(updatedProfile);
      
      await UserController.updateProfile(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockUserService.updateUserProfile).toHaveBeenCalledWith('user_123', updateData);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: 'user_123',
          email: 'updated@example.com',
          name: 'Updated Name'
        }),
        message: 'User profile updated successfully'
      });
    });
    
    it('should call next with error if user is not authenticated', async () => {
      mockRequest.user = undefined;
      
      await UserController.updateProfile(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockUserService.updateUserProfile).not.toHaveBeenCalled();
    });
  });
  
  describe('setInterests', () => {
    it('should update user interests successfully', async () => {
      const interests = ['mystery', 'science'];
      mockRequest.body = { interests };
      
      const updatedProfile = {
        id: 'user_123',
        email: 'test@example.com',
        name: 'Test User',
        hashedPassword: 'hashedpassword',
        interests: ['mystery', 'science']
      };
      
      mockUserService.setUserInterests.mockResolvedValueOnce(updatedProfile);
      
      await UserController.setInterests(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockUserService.setUserInterests).toHaveBeenCalledWith('user_123', interests);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        data: expect.objectContaining({
          interests: ['mystery', 'science']
        }),
        message: 'User interests updated successfully'
      });
    });
    
    it('should call next with error if interests is not an array', async () => {
      mockRequest.body = { interests: 'not-an-array' };
      
      await UserController.setInterests(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockUserService.setUserInterests).not.toHaveBeenCalled();
    });
    
    it('should call next with error if interests is missing', async () => {
      mockRequest.body = {};
      
      await UserController.setInterests(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );
      
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockUserService.setUserInterests).not.toHaveBeenCalled();
    });
  });
});