import { Router } from 'express';
import {
  addCategory,
  changeItemStatus,
  confirmItemRecovery,
  editCategory,
  getAdminCategories,
  getAdminItemDetail,
  getAdminOverview,
  getAllClaimsForAdmin,
  getAllReportsForAdmin,
  getAuditLogs,
  getStudentDetail,
  getStudents,
  moderateReport,
  removeCategory,
  reviewClaim,
  updateStudentAccountStatus,
  updateStudentProfileByAdmin,
} from '../controllers/adminController.js';
import {
  loadCurrentUser,
  requireAdmin,
  verifyFirebaseToken,
} from '../middleware/authMiddleware.js';

const router = Router();

router.use(verifyFirebaseToken, loadCurrentUser, requireAdmin);

router.get('/overview', getAdminOverview);

router.get('/students', getStudents);
router.get('/students/:id', getStudentDetail);
router.patch('/students/:id/status', updateStudentAccountStatus);
router.put('/students/:id', updateStudentProfileByAdmin);

router.get('/items', getAllReportsForAdmin);
router.get('/items/:id', getAdminItemDetail);
router.patch('/items/:id/moderate', moderateReport);
router.patch('/items/:id/recover', confirmItemRecovery);
router.patch('/items/:id/status', changeItemStatus);

router.get('/claims', getAllClaimsForAdmin);
router.patch('/claims/:id/review', reviewClaim);

router.get('/categories', getAdminCategories);
router.post('/categories', addCategory);
router.put('/categories/:id', editCategory);
router.delete('/categories/:id', removeCategory);

router.get('/audit-logs', getAuditLogs);

export default router;
