import { Router } from 'express';
import {
  deleteMyItem,
  editMyItem,
  getExploreItems,
  getItemById,
  getMyItems,
  submitItemReport,
} from '../controllers/itemController.js';
import {
  loadCurrentUser,
  optionalFirebaseToken,
  requireActiveUser,
  requireStudent,
  verifyFirebaseToken,
} from '../middleware/authMiddleware.js';
import { uploadItemImage } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/', getExploreItems);
router.get('/my', verifyFirebaseToken, loadCurrentUser, requireStudent, getMyItems);
router.get('/:id', optionalFirebaseToken, getItemById);

router.post(
  '/',
  verifyFirebaseToken,
  loadCurrentUser,
  requireStudent,
  requireActiveUser,
  uploadItemImage.single('image'),
  submitItemReport
);

router.put(
  '/:id',
  verifyFirebaseToken,
  loadCurrentUser,
  requireStudent,
  requireActiveUser,
  uploadItemImage.single('image'),
  editMyItem
);

router.delete(
  '/:id',
  verifyFirebaseToken,
  loadCurrentUser,
  requireStudent,
  requireActiveUser,
  deleteMyItem
);

export default router;
