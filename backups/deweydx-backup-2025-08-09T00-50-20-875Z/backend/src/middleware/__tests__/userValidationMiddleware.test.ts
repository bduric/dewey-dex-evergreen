import { Request, Response, NextFunction } from 'express';
import { validateRegistrationMiddleware, validateLoginMiddleware, validateProfileUpdateMiddleware } from '../userValidationMiddleware';
import { ApiError } from '../../utils/ApiError';

// Mock request, response, and next function
const mockRequest = (body = {}) => ({ body }) as Request;
const mockResponse = () => {
  const res = {} as Response;
  return res;
};
const mockNext = jest.fn() as NextFunction;

describe('User Validation Middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('validateRegistrationMiddleware', () => {
    it('should call next() for valid registration data', () => {
      const req = mockRequest({
        libraryCardId: 'ABC-123456',
        email: 'user@example.com',
        password: 'Password1!',
        name: 'John Doe'
      });
      
      validateRegistrationMiddleware(req, mockResponse(), mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should call next() with ApiError for invalid registration data', () => {
      const req = mockRequest({
        libraryCardId: 'invalid',
        email: 'invalid-email',
        password: 'weak',
        name: 'J'
      });
      
      validateRegistrationMiddleware(req, mockResponse(), mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockNext.mock.calls[0][0]).toBeInstanceOf(ApiError);
      expect(mockNext.mock.calls[0][0].statusCode).toBe(400);
      expect(mockNext.mock.calls[0][0].code).toBe('VALIDATION_ERROR');
    });
  });

  describe('validateLoginMiddleware', () => {
    it('should call next() for valid login data', () => {
      const req = mockRequest({
        email: 'user@example.com',
        password: 'Password1!'
      });
      
      validateLoginMiddleware(req, mockResponse(), mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should call next() with ApiError for invalid login data', () => {
      const req = mockRequest({
        email: 'invalid-email'
      });
      
      validateLoginMiddleware(req, mockResponse(), mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockNext.mock.calls[0][0]).toBeInstanceOf(ApiError);
      expect(mockNext.mock.calls[0][0].statusCode).toBe(400);
      expect(mockNext.mock.calls[0][0].code).toBe('VALIDATION_ERROR');
    });
  });

  describe('validateProfileUpdateMiddleware', () => {
    it('should call next() for valid profile update data', () => {
      const req = mockRequest({
        name: 'John Doe',
        email: 'user@example.com'
      });
      
      validateProfileUpdateMiddleware(req, mockResponse(), mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should call next() for empty profile update data', () => {
      const req = mockRequest({});
      
      validateProfileUpdateMiddleware(req, mockResponse(), mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should call next() with ApiError for invalid profile update data', () => {
      const req = mockRequest({
        name: 'J',
        email: 'invalid-email'
      });
      
      validateProfileUpdateMiddleware(req, mockResponse(), mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockNext.mock.calls[0][0]).toBeInstanceOf(ApiError);
      expect(mockNext.mock.calls[0][0].statusCode).toBe(400);
      expect(mockNext.mock.calls[0][0].code).toBe('VALIDATION_ERROR');
    });
  });
});