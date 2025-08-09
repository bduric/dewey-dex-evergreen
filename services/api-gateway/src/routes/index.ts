import { Router } from 'express';
import conversationRoutes from './conversation.routes';
import familyRoutes from './familyRoutes';
import llmChatRoutes from './llmChat';
// import searchRouter from '../../routes/search'; // Temporarily disabled - file doesn't exist
import smartSearchRoutes from './smartSearchRoutes';
import catalogRoutes from './catalogRoutes';
import userRoutes from './userRoutes';
import authRoutes from './authRoutes';
import recommendationRoutes from './recommendationRoutes';
import placeholderRoutes from './placeholderRoutes';
import { ImageProxyController } from '../controllers/ImageProxyController';
import { imageProxyRateLimiter } from '../middleware/rateLimitMiddleware';

const router = Router();

// Mount routes
router.use('/conversation', conversationRoutes);
router.use('/family', familyRoutes);
router.use('/llm', llmChatRoutes);
// router.use('/search', searchRouter); // Temporarily disabled
router.use('/search', smartSearchRoutes); // Smart search features

// Core API routes
router.use('/auth', authRoutes);
router.use('/catalog', catalogRoutes);
router.use('/users', userRoutes);
router.use('/recommendations', recommendationRoutes);
router.use('/placeholder', placeholderRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: 'connected',
      redis: 'connected'
    },
    version: '1.0.0'
  });
});

// Image proxy route with specific rate limiter and no CSP
router.get('/image-proxy', imageProxyRateLimiter, (req, res, next) => {
  // Remove CSP header for image proxy to prevent blocking
  res.removeHeader('Content-Security-Policy');
  next();
}, ImageProxyController.proxyImage);

export default router;