import { Router } from 'express';
import { ConversationController } from '../controllers/conversation.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { extractCityId } from '../middleware/cityMiddleware';

const router = Router();
const conversationController = new ConversationController();

// Apply city detection middleware to all routes
router.use(extractCityId);

/**
 * @route POST /api/conversation
 * @desc Process a new message in a conversation
 * @access Private
 */
router.post(
  '/',
  authMiddleware,
  conversationController.processMessage.bind(conversationController)
);

/**
 * @route GET /api/conversation/:sessionId
 * @desc Get conversation history by session ID
 * @access Private
 */
router.get(
  '/:sessionId',
  authMiddleware,
  conversationController.getConversation.bind(conversationController)
);

/**
 * @route POST /api/conversation/refine
 * @desc Refine search based on previous conversation
 * @access Private
 */
router.post(
  '/refine',
  authMiddleware,
  conversationController.refineSearch.bind(conversationController)
);

export default router;