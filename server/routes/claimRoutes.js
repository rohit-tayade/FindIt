import { Router } from 'express';
import {
  cancelMyClaim,
  getMyClaims,
  submitClaim,
} from '../controllers/claimController.js';
import {
  loadCurrentUser,
  requireActiveUser,
  requireStudent,
  verifyFirebaseToken,
} from '../middleware/authMiddleware.js';

const router = Router();

router.use(verifyFirebaseToken, loadCurrentUser, requireStudent);

router.get('/my', getMyClaims);
router.post('/', requireActiveUser, submitClaim);
router.patch('/:id/cancel', requireActiveUser, cancelMyClaim);

export default router;
