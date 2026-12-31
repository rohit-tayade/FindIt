import { Router } from 'express';
import { getStudentDashboard } from '../controllers/studentController.js';
import {
  loadCurrentUser,
  requireStudent,
  verifyFirebaseToken,
} from '../middleware/authMiddleware.js';

const router = Router();

router.use(verifyFirebaseToken, loadCurrentUser, requireStudent);

router.get('/dashboard', getStudentDashboard);

export default router;
