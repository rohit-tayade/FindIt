import { Router } from 'express';
import {
  getMyNotifications,
  readAllNotifications,
  readNotification,
} from '../controllers/notificationController.js';
import { loadCurrentUser, verifyFirebaseToken } from '../middleware/authMiddleware.js';

const router = Router();

router.use(verifyFirebaseToken, loadCurrentUser);

router.get('/', getMyNotifications);
router.patch('/read-all', readAllNotifications);
router.patch('/:id/read', readNotification);

export default router;
