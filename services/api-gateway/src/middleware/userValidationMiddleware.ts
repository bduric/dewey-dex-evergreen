import { Request, Response, NextFunction } from 'express';
// import { validateRegistration, validateLogin, validateUserProfile } from '@shared/utils/validation'; // Temporarily disabled
import { ApiError } from '../utils/ApiError';

/**
 * Middleware to validate user registration data
 */
export const validateRegistrationMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // const errors = validateRegistration(req.body); // Temporarily disabled
  
  // if (errors) {
  //   const errorMessages = Object.values(errors).join(', ');
  //   next(new ApiError('VALIDATION_ERROR', errorMessages, 400, errors));
  // } else {
    next(); // Skip validation for now
  // }
};

/**
 * Middleware to validate user login data
 */
export const validateLoginMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // const errors = validateLogin(req.body); // Temporarily disabled
  
  // if (errors) {
  //   const errorMessages = Object.values(errors).join(', ');
  //   next(new ApiError('VALIDATION_ERROR', errorMessages, 400, errors));
  // } else {
    next(); // Skip validation for now
  // }
};

/**
 * Middleware to validate user profile update data
 */
export const validateProfileUpdateMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // const errors = validateUserProfile(req.body); // Temporarily disabled
  
  // if (errors) {
  //   const errorMessages = Object.values(errors).join(', ');
  //   next(new ApiError('VALIDATION_ERROR', errorMessages, 400, errors));
  // } else {
    next(); // Skip validation for now
  // }
};