import { Router } from 'express';
import { SimpleAuthController } from '../controllers/SimpleAuthController';

const router = Router();
const authController = new SimpleAuthController();

// Mount auth routes
router.use('/auth', authController.getRouter());

export default router;