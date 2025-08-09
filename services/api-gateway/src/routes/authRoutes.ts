import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { validateRegistrationMiddleware, validateLoginMiddleware } from '../middleware/userValidationMiddleware';
import { authMiddleware } from '../middleware/authMiddleware';
import { uploadIDImage, handleUploadError } from '../middleware/uploadMiddleware';

const router = Router();

/**
 * @route POST /auth/register
 * @desc Register a new user
 * @access Public
 */
router.post('/register', validateRegistrationMiddleware, AuthController.register);

/**
 * @route POST /auth/login
 * @desc Authenticate a user
 * @access Public
 */
router.post('/login', validateLoginMiddleware, AuthController.login);

/**
 * @route POST /auth/logout
 * @desc Logout a user by blacklisting their token
 * @access Private
 */
router.post('/logout', authMiddleware, AuthController.logout);

/**
 * @route GET /auth/verify-token
 * @desc Verify JWT token
 * @access Private
 */
router.get('/verify-token', authMiddleware, AuthController.verifyToken);

/**
 * @route POST /auth/reset-password
 * @desc Initiate password reset
 * @access Public
 */
router.post('/reset-password', AuthController.initiatePasswordReset);

/**
 * @route GET /auth/reset-password/validate
 * @desc Validate a password reset token
 * @access Public
 */
router.get('/reset-password/validate/:token', AuthController.validateResetToken);

/**
 * @route POST /auth/reset-password/complete
 * @desc Complete password reset
 * @access Public
 */
router.post('/reset-password/complete', AuthController.completePasswordReset);

/**
 * @route POST /auth/upload-id
 * @desc Upload ID image for OCR processing
 * @access Public
 */
router.post('/upload-id', uploadIDImage, handleUploadError, AuthController.uploadID);

/**
 * @route GET /auth/upload-id/queue-status
 * @desc Get ID processing queue status
 * @access Public
 */
router.get('/upload-id/queue-status', AuthController.getQueueStatus);

export default router;