import { Router } from 'express';
import {
  getCurrentProfile,
  registerStudent,
  updateCurrentProfile,
} from '../controllers/authController.js';
import { loadCurrentUser, requireAdmin, verifyFirebaseToken } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', verifyFirebaseToken, registerStudent);
router.get('/me', verifyFirebaseToken, loadCurrentUser, getCurrentProfile);
router.get('/admin-session', verifyFirebaseToken, loadCurrentUser, requireAdmin, getCurrentProfile);
router.put('/profile', verifyFirebaseToken, loadCurrentUser, updateCurrentProfile);

export default router;
