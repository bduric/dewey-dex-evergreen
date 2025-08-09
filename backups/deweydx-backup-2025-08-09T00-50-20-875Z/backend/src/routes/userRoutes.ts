import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { PersonalListController } from '../controllers/PersonalListController';
import { borrowedItemController } from '../controllers/BorrowedItemController';
import { holdController } from '../controllers/HoldController';
import { authMiddleware } from '../middleware/authMiddleware';
import { extractCityId } from '../middleware/cityMiddleware';

const router = Router();

// Apply city detection middleware to all routes
router.use(extractCityId);

/**
 * @route GET /users/profile
 * @desc Get user profile
 * @access Private
 */
router.get('/profile', authMiddleware, UserController.getProfile);

/**
 * @route PUT /users/profile
 * @desc Update user profile
 * @access Private
 */
router.put('/profile', authMiddleware, UserController.updateProfile);

/**
 * @route PUT /users/interests
 * @desc Set user interests
 * @access Private
 */
router.put('/interests', authMiddleware, UserController.setInterests);

/**
 * @route GET /users/list
 * @desc Get user's personal list (legacy path)
 * @access Private
 */
router.get('/list', authMiddleware, PersonalListController.getList);

/**
 * @route POST /users/list
 * @desc Add item to personal list (legacy path)
 * @access Private
 */
router.post('/list', authMiddleware, PersonalListController.addToList);

/**
 * @route DELETE /users/list/:itemId
 * @desc Remove item from personal list (legacy path)
 * @access Private
 */
router.delete('/list/:itemId', authMiddleware, PersonalListController.removeFromList);

/**
 * @route GET /users/my-list
 * @desc Get user's personal list
 * @access Private
 */
router.get('/my-list', authMiddleware, PersonalListController.getList);

/**
 * @route POST /users/my-list
 * @desc Add item to personal list
 * @access Private
 */
router.post('/my-list', authMiddleware, PersonalListController.addToList);

/**
 * @route DELETE /users/my-list/:itemId
 * @desc Remove item from personal list
 * @access Private
 */
router.delete('/my-list/:itemId', authMiddleware, PersonalListController.removeFromList);

/**
 * @route GET /users/borrowed-items
 * @desc Get user's borrowed items
 * @access Private
 */
router.get('/borrowed-items', authMiddleware, borrowedItemController.getBorrowedItems.bind(borrowedItemController));

/**
 * @route POST /users/borrowed-items/:id/renew
 * @desc Renew a borrowed item
 * @access Private
 */
router.post('/borrowed-items/:id/renew', authMiddleware, borrowedItemController.renewItem.bind(borrowedItemController));

/**
 * @route POST /users/borrowed-items/:id/return
 * @desc Return a borrowed item
 * @access Private
 */
router.post('/borrowed-items/:id/return', authMiddleware, borrowedItemController.returnItem.bind(borrowedItemController));

/**
 * @route GET /users/borrowing-stats
 * @desc Get borrowing statistics for the user
 * @access Private
 */
router.get('/borrowing-stats', authMiddleware, borrowedItemController.getBorrowingStats.bind(borrowedItemController));

/**
 * @route GET /users/holds
 * @desc Get user's holds
 * @access Private
 */
router.get('/holds', authMiddleware, holdController.getUserHolds.bind(holdController));

/**
 * @route POST /users/holds
 * @desc Place a hold on an item
 * @access Private
 */
router.post('/holds', authMiddleware, holdController.placeHold.bind(holdController));

/**
 * @route DELETE /users/holds/:id
 * @desc Cancel a hold
 * @access Private
 */
router.delete('/holds/:id', authMiddleware, holdController.cancelHold.bind(holdController));

/**
 * @route GET /users/hold-stats
 * @desc Get hold statistics for the user
 * @access Private
 */
router.get('/hold-stats', authMiddleware, holdController.getHoldStats.bind(holdController));

export default router;