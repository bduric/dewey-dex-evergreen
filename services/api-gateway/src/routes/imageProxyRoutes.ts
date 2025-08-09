import express from 'express';
import { ImageProxyController } from '../controllers/ImageProxyController';
import { imageProxyRateLimiter } from '../middleware/rateLimitMiddleware';

const router = express.Router();

// Apply rate limiter to all image proxy routes
router.use(imageProxyRateLimiter);

// GET /api/image-proxy?url=<encoded-url>
router.get('/', ImageProxyController.proxyImage);

export default router;
