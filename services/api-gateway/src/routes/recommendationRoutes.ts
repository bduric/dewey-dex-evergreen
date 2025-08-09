import { Router } from 'express';
import { recommendationController } from '../controllers/recommendationController';
import { authMiddleware } from '../middleware/authMiddleware';
import { extractCityId } from '../middleware/cityMiddleware';

const router = Router();

// Apply city detection middleware to all routes
router.use(extractCityId);

/**
 * @route   GET /api/recommendations/similar/:itemId
 * @desc    Get similar items based on content similarity
 * @access  Public
 */
router.get('/similar/:itemId', recommendationController.getSimilarItems.bind(recommendationController));

/**
 * @route   GET /api/recommendations/for-you
 * @desc    Get personalized recommendations for the authenticated user
 * @access  Private
 */
router.get('/for-you', authMiddleware, recommendationController.getPersonalizedRecommendations.bind(recommendationController));

/**
 * @route   GET /api/recommendations/top-titles
 * @desc    Get popular items based on ratings and popularity
 * @access  Public
 */
router.get('/top-titles', recommendationController.getPopularItems.bind(recommendationController));

/**
 * @route   GET /api/recommendations/by-category/:category
 * @desc    Get recommendations by category
 * @access  Public
 */
router.get('/by-category/:category', recommendationController.getRecommendationsByCategory.bind(recommendationController));

/**
 * @route   GET /api/recommendations/trending
 * @desc    Get trending items (recently added with high popularity)
 * @access  Public
 */
router.get('/trending', recommendationController.getTrendingItems.bind(recommendationController));


// Keep backward compatibility with old routes
router.get('/similar/:id', recommendationController.getSimilarItems.bind(recommendationController));
router.get('/personalized', authMiddleware, recommendationController.getPersonalizedRecommendations.bind(recommendationController));
router.get('/popular', recommendationController.getPopularItems.bind(recommendationController));
router.get('/category/:category', recommendationController.getRecommendationsByCategory.bind(recommendationController));

export default router;