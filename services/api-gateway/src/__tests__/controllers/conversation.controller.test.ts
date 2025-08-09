import { Request, Response } from 'express';
import { ConversationController } from '../../controllers/conversation.controller';
import { ConversationService } from '../../services/conversation.service';

// Mock the ConversationService
jest.mock('../../services/conversation.service');

describe('ConversationController', () => {
  let conversationController: ConversationController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Create mock response
    mockJson = jest.fn().mockReturnThis();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    mockResponse = {
      status: mockStatus,
      json: mockJson
    };
    
    // Create controller instance
    conversationController = new ConversationController();
  });

  describe('processMessage', () => {
    it('should return 400 when userId is missing', async () => {
      // Arrange
      mockRequest = {
        body: {
          message: 'Test message'
        }
      };
      
      // Act
      await conversationController.processMessage(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INVALID_REQUEST'
          })
        })
      );
    });

    it('should return 400 when message is missing', async () => {
      // Arrange
      mockRequest = {
        body: {
          userId: 'user123'
        }
      };
      
      // Act
      await conversationController.processMessage(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INVALID_REQUEST'
          })
        })
      );
    });

    it('should return 200 with response data when request is valid', async () => {
      // Arrange
      mockRequest = {
        body: {
          userId: 'user123',
          message: 'Test message'
        }
      };
      
      // Mock the service response
      const mockServiceResponse = {
        sessionId: 'session123',
        message: {
          id: 'msg123',
          role: 'ASSISTANT',
          content: 'Test response',
          timestamp: new Date()
        },
        context: {}
      };
      
      // Get the mocked ConversationService instance
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.processMessage.mockResolvedValueOnce(mockServiceResponse);
      
      // Act
      await conversationController.processMessage(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          data: mockServiceResponse
        })
      );
    });

    it('should return 500 when service throws an error', async () => {
      // Arrange
      mockRequest = {
        body: {
          userId: 'user123',
          message: 'Test message'
        }
      };
      
      // Mock the service to throw an error
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.processMessage.mockRejectedValueOnce(new Error('Test error'));
      
      // Act
      await conversationController.processMessage(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INTERNAL_SERVER_ERROR'
          })
        })
      );
    });
  });

  describe('getConversation', () => {
    it('should return 400 when sessionId is missing', async () => {
      // Arrange
      mockRequest = {
        params: {},
        query: {
          userId: 'user123'
        }
      };
      
      // Act
      await conversationController.getConversation(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INVALID_REQUEST'
          })
        })
      );
    });

    it('should return 404 when session is not found', async () => {
      // Arrange
      mockRequest = {
        params: {
          sessionId: 'non-existent-session'
        },
        query: {
          userId: 'user123'
        }
      };
      
      // Mock the service to return null
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.getSession.mockResolvedValueOnce(null);
      
      // Act
      await conversationController.getConversation(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'NOT_FOUND'
          })
        })
      );
    });

    it('should return 403 when user does not have access to session', async () => {
      // Arrange
      mockRequest = {
        params: {
          sessionId: 'session123'
        },
        query: {
          userId: 'user123'
        }
      };
      
      // Mock the service to return a session with different userId
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.getSession.mockResolvedValueOnce({
        id: 'session123',
        userId: 'different-user',
        messages: [],
        context: {},
        createdAt: new Date(),
        updatedAt: new Date()
      });
      
      // Act
      await conversationController.getConversation(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(403);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'FORBIDDEN'
          })
        })
      );
    });

    it('should return 200 with session data when request is valid', async () => {
      // Arrange
      mockRequest = {
        params: {
          sessionId: 'session123'
        },
        query: {
          userId: 'user123'
        }
      };
      
      // Mock the service response
      const mockSession = {
        id: 'session123',
        userId: 'user123',
        messages: [],
        context: {},
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      // Mock the service to return the session
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.getSession.mockResolvedValueOnce(mockSession);
      
      // Act
      await conversationController.getConversation(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          data: mockSession
        })
      );
    });

    it('should return 500 when service throws an error', async () => {
      // Arrange
      mockRequest = {
        params: {
          sessionId: 'session123'
        },
        query: {
          userId: 'user123'
        }
      };
      
      // Mock the service to throw an error
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.getSession.mockRejectedValueOnce(new Error('Test error'));
      
      // Act
      await conversationController.getConversation(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INTERNAL_SERVER_ERROR'
          })
        })
      );
    });
  });
  
  describe('refineSearch', () => {
    it('should return 400 when required fields are missing', async () => {
      // Arrange
      mockRequest = {
        body: {
          userId: 'user123',
          sessionId: 'session123'
          // Missing refinements
        }
      };
      
      // Act
      await conversationController.refineSearch(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INVALID_REQUEST'
          })
        })
      );
    });
    
    it('should return 200 with response data when request is valid', async () => {
      // Arrange
      mockRequest = {
        body: {
          userId: 'user123',
          sessionId: 'session123',
          refinements: [
            {
              type: 'GENRE',
              value: 'fantasy',
              timestamp: new Date()
            }
          ]
        }
      };
      
      // Mock the service response
      const mockServiceResponse = {
        sessionId: 'session123',
        message: {
          id: 'msg123',
          role: 'ASSISTANT',
          content: 'Test response',
          timestamp: new Date()
        },
        recommendations: [],
        context: {}
      };
      
      // Get the mocked ConversationService instance
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.refineSearch.mockResolvedValueOnce(mockServiceResponse);
      
      // Act
      await conversationController.refineSearch(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(200);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          data: mockServiceResponse
        })
      );
    });
    
    it('should return 500 when service throws an error', async () => {
      // Arrange
      mockRequest = {
        body: {
          userId: 'user123',
          sessionId: 'session123',
          refinements: [
            {
              type: 'GENRE',
              value: 'fantasy',
              timestamp: new Date()
            }
          ]
        }
      };
      
      // Mock the service to throw an error
      const conversationServiceInstance = (conversationController as any).conversationService;
      conversationServiceInstance.refineSearch.mockRejectedValueOnce(new Error('Test error'));
      
      // Act
      await conversationController.refineSearch(
        mockRequest as Request,
        mockResponse as Response
      );
      
      // Assert
      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: 'INTERNAL_SERVER_ERROR'
          })
        })
      );
    });
  });
});