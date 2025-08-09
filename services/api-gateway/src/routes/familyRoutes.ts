import express from 'express';
import { FamilyController } from '../controllers/FamilyController';
import { authMiddleware } from '../middleware/authMiddleware';
import { familyAccessMiddleware } from '../middleware/familyAccessMiddleware';

const router = express.Router();
const familyController = new FamilyController();

/**
 * @route POST /family/link-minor
 * @desc Link minor account to parent account
 * @access Private
 */
router.post('/link-minor', authMiddleware, (req, res) => {
  familyController.linkMinorAccount(req, res);
});

/**
 * @route GET /family/accounts
 * @desc Get linked family accounts
 * @access Private
 */
router.get('/accounts', authMiddleware, (req, res) => {
  familyController.getLinkedAccounts(req, res);
});

/**
 * @route GET /family/activity
 * @desc Get family borrowing activity
 * @access Private
 */
router.get('/activity', authMiddleware, (req, res) => {
  familyController.getFamilyActivity(req, res);
});

/**
 * @route DELETE /family/unlink/:minorId
 * @desc Unlink minor account
 * @access Private (requires family access permission)
 */
router.delete('/unlink/:minorId', authMiddleware, familyAccessMiddleware, (req, res) => {
  familyController.unlinkMinorAccount(req, res);
});

export default router;