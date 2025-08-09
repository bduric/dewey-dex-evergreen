import { Request, Response, NextFunction } from 'express';
import { familyAccessMiddleware } from '../../middleware/familyAccessMiddleware';
import { ServiceContainer } from '../../services/ServiceContainer';

// Mock dependencies
jest.mock('../../services/ServiceContainer');

describe('familyAccessMiddleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let mockFamilyService: any;
  let mockServiceContainer: any;
  let responseJson: jest.Mock;
  let responseStatus: jest.Mock;

  beforeEach(() => {
    // Create mock family service
    mockFamilyService = {
      hasMinorAccessPermission: jest.fn()
    };
    
    // Mock ServiceContainer
    mockServiceContainer = {
      getFamilyService: jest.fn().mockReturnValue(mockFamilyService)
    };
    
    (ServiceContainer.getInstance as jest.Mock).mockReturnValue(mockServiceContainer);
    
    // Create mock request, response, and next function
    responseJson = jest.fn().mockReturnThis();
    responseStatus = jest.fn().mockReturnValue({ json: responseJson });
    
    mockRequest = {
      user: { id: 'parent123' },
      params: { minorId: 'minor456' },
      query: {}
    };
    
    mockResponse = {
      status: responseStatus,
      json: responseJson
    };
    
    mockNext = jest.fn();
  });

  it('should call next if user has permission', async () => {
    // Setup
    mockFamilyService.hasMinorAccessPermission.mockResolvedValue(true);
    
    // Execute
    await familyAccessMiddleware(mockRequest as Request, mockResponse as Response, mockNext);
    
    // Assert
    expect(mockFamilyService.hasMinorAccessPermission).toHaveBeenCalledWith('parent123', 'minor456');
    expect(mockNext).toHaveBeenCalled();
    expect(responseStatus).not.toHaveBeenCalled();
  });

  it('should return 401 if user is not authenticated', async () => {
    // Setup
    mockRequest.user = undefined;
    
    // Execute
    await familyAccessMiddleware(mockRequest as Request, mockResponse as Response, mockNext);
    
    // Assert
    expect(responseStatus).toHaveBeenCalledWith(401);
    expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
      error: expect.objectContaining({
        code: 'UNAUTHORIZED'
      })
    }));
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 400 if minorId is missing', async () => {
    // Setup
    mockRequest.params = {};
    mockRequest.query = {};
    
    // Execute
    await familyAccessMiddleware(mockRequest as Request, mockResponse as Response, mockNext);
    
    // Assert
    expect(responseStatus).toHaveBeenCalledWith(400);
    expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
      error: expect.objectContaining({
        code: 'VALIDATION_ERROR'
      })
    }));
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 403 if user does not have permission', async () => {
    // Setup
    mockFamilyService.hasMinorAccessPermission.mockResolvedValue(false);
    
    // Execute
    await familyAccessMiddleware(mockRequest as Request, mockResponse as Response, mockNext);
    
    // Assert
    expect(responseStatus).toHaveBeenCalledWith(403);
    expect(responseJson).toHaveBeenCalledWith(expect.objectContaining({
      error: expect.objectContaining({
        code: 'PERMISSION_DENIED'
      })
    }));
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should use minorId from query if not in params', async () => {
    // Setup
    mockRequest.params = {};
    mockRequest.query = { minorId: 'minor456' };
    mockFamilyService.hasMinorAccessPermission.mockResolvedValue(true);
    
    // Execute
    await familyAccessMiddleware(mockRequest as Request, mockResponse as Response, mockNext);
    
    // Assert
    expect(mockFamilyService.hasMinorAccessPermission).toHaveBeenCalledWith('parent123', 'minor456');
    expect(mockNext).toHaveBeenCalled();
  });
});