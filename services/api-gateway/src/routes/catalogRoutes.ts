import { Router } from 'express';
import { catalogController } from '../controllers/catalogController';
import { authenticate } from '../middleware/authMiddleware';
import { extractCityId } from '../middleware/cityMiddleware';

const router = Router();

// Apply city detection middleware to all routes
router.use(extractCityId);

// Public endpoints
router.get('/items/:id', catalogController.getItemById.bind(catalogController));
router.get('/search', catalogController.searchItems.bind(catalogController));
router.get('/categories', catalogController.getCategories.bind(catalogController));
router.get('/new-arrivals', catalogController.getNewArrivals.bind(catalogController));
router.get('/availability/:id', catalogController.checkAvailability.bind(catalogController));

// Protected endpoints (require authentication)
router.post('/borrow/:id', authenticate, catalogController.borrowItem.bind(catalogController));
router.post('/hold/:id', authenticate, catalogController.placeHold.bind(catalogController));

export default router;