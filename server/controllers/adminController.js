import { getOverviewStats, listAuditLogs } from '../models/adminModel.js';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../models/categoryModel.js';
import { adminListClaims, adminReviewClaim } from '../models/claimModel.js';
import {
  adminGetItemDetail,
  adminListAllItems,
  adminMarkItemRecovered,
  adminModerateItem,
  adminUpdateItemStatus,
} from '../models/itemModel.js';
import {
  adminUpdateStudentProfile,
  adminUpdateStudentStatus,
  getStudentDetailForAdmin,
  listStudents,
} from '../models/userModel.js';
import { cleanText, validateProfileUpdateInput } from '../utils/validation.js';

export async function getAdminOverview(_req, res, next) {
  try {
    const overview = await getOverviewStats();
    return res.json(overview);
  } catch (error) {
    return next(error);
  }
}

export async function getStudents(req, res, next) {
  try {
    const students = await listStudents({
      search: req.query.search || '',
      status: (req.query.status || 'ALL').toUpperCase(),
    });
    return res.json({ students });
  } catch (error) {
    return next(error);
  }
}

export async function getStudentDetail(req, res, next) {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'Invalid student ID.' });
    }
    const detail = await getStudentDetailForAdmin(studentId);
    if (!detail) {
      return res.status(404).json({ error: 'Student not found.' });
    }
    return res.json(detail);
  } catch (error) {
    return next(error);
  }
}

export async function updateStudentAccountStatus(req, res, next) {
  try {
    const studentId = Number(req.params.id);
    const nextStatus = cleanText(req.body.account_status).toUpperCase();
    const reason = cleanText(req.body.reason);

    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'Invalid student ID.' });
    }
    if (!['ACTIVE', 'REJECTED', 'SUSPENDED', 'DEACTIVATED'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid account status.' });
    }
    if (['REJECTED', 'SUSPENDED', 'DEACTIVATED'].includes(nextStatus) && reason.length < 3) {
      return res.status(400).json({
        error: 'Please provide a reason (at least 3 characters) when rejecting, suspending, or deactivating an account.',
      });
    }

    const updated = await adminUpdateStudentStatus({
      studentId,
      nextStatus,
      reason,
      adminUserId: req.currentUser.user_id,
    });
    return res.json({ message: 'Student status updated.', student: updated });
  } catch (error) {
    return next(error);
  }
}

export async function updateStudentProfileByAdmin(req, res, next) {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'Invalid student ID.' });
    }
    const { isValid, errors, data } = validateProfileUpdateInput(req.body);
    if (!isValid) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const updated = await adminUpdateStudentProfile({
      studentId,
      profile: data,
      adminUserId: req.currentUser.user_id,
    });
    return res.json({ message: 'Student profile updated.', student: updated });
  } catch (error) {
    return next(error);
  }
}

export async function getAllReportsForAdmin(req, res, next) {
  try {
    const items = await adminListAllItems({
      search: req.query.search || '',
      moderationStatus: (req.query.moderation_status || 'ALL').toUpperCase(),
      itemStatus: (req.query.item_status || 'ALL').toUpperCase(),
      reportType: (req.query.report_type || 'ALL').toUpperCase(),
    });
    return res.json({ items });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminItemDetail(req, res, next) {
  try {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }
    const detail = await adminGetItemDetail(itemId);
    if (!detail) {
      return res.status(404).json({ error: 'Item report not found.' });
    }
    return res.json(detail);
  } catch (error) {
    return next(error);
  }
}

export async function moderateReport(req, res, next) {
  try {
    const itemId = Number(req.params.id);
    const nextModerationStatus = cleanText(req.body.moderation_status).toUpperCase();
    const reason = cleanText(req.body.reason);

    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }
    if (!['APPROVED', 'REJECTED'].includes(nextModerationStatus)) {
      return res.status(400).json({ error: 'Moderation status must be APPROVED or REJECTED.' });
    }
    if (nextModerationStatus === 'REJECTED' && reason.length < 3) {
      return res.status(400).json({ error: 'Please provide a rejection reason.' });
    }

    const item = await adminModerateItem({
      itemId,
      nextModerationStatus,
      reason,
      adminUserId: req.currentUser.user_id,
    });
    return res.json({ message: `Report ${nextModerationStatus.toLowerCase()}.`, item });
  } catch (error) {
    return next(error);
  }
}

export async function confirmItemRecovery(req, res, next) {
  try {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const item = await adminMarkItemRecovered({
      itemId,
      adminUserId: req.currentUser.user_id,
    });
    return res.json({ message: 'Item handover confirmed and marked RECOVERED.', item });
  } catch (error) {
    return next(error);
  }
}

export async function changeItemStatus(req, res, next) {
  try {
    const itemId = Number(req.params.id);
    const nextItemStatus = cleanText(req.body.item_status).toUpperCase();
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }
    if (!['OPEN', 'CLAIM_PENDING', 'RECOVERED', 'CLOSED'].includes(nextItemStatus)) {
      return res.status(400).json({ error: 'Invalid item status.' });
    }

    const item = await adminUpdateItemStatus({
      itemId,
      nextItemStatus,
      adminUserId: req.currentUser.user_id,
    });
    return res.json({ message: 'Item status updated.', item });
  } catch (error) {
    return next(error);
  }
}

export async function getAllClaimsForAdmin(req, res, next) {
  try {
    const claims = await adminListClaims({
      status: (req.query.claim_status || 'ALL').toUpperCase(),
      search: req.query.search || '',
    });
    return res.json({ claims });
  } catch (error) {
    return next(error);
  }
}

export async function reviewClaim(req, res, next) {
  try {
    const claimId = Number(req.params.id);
    const decision = cleanText(req.body.claim_status).toUpperCase();
    const adminRemark = cleanText(req.body.admin_remark);

    if (!Number.isInteger(claimId) || claimId <= 0) {
      return res.status(400).json({ error: 'Invalid claim ID.' });
    }
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
    }
    if (decision === 'REJECTED' && adminRemark.length < 3) {
      return res.status(400).json({ error: 'Please include an administrator remark when rejecting a claim.' });
    }

    const claim = await adminReviewClaim({
      claimId,
      decision,
      adminRemark,
      adminUserId: req.currentUser.user_id,
    });
    return res.json({ message: `Claim ${decision.toLowerCase()}.`, claim });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminCategories(_req, res, next) {
  try {
    const categories = await listCategories();
    return res.json({ categories });
  } catch (error) {
    return next(error);
  }
}

export async function addCategory(req, res, next) {
  try {
    const categoryName = cleanText(req.body.category_name);
    const description = cleanText(req.body.description);
    if (categoryName.length < 2 || categoryName.length > 80) {
      return res.status(400).json({ error: 'Category name must be between 2 and 80 characters.' });
    }

    const category = await createCategory({
      categoryName,
      description,
      adminUserId: req.currentUser.user_id,
    });
    return res.status(201).json({ message: 'Category created.', category });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }
    return next(error);
  }
}

export async function editCategory(req, res, next) {
  try {
    const categoryId = Number(req.params.id);
    const categoryName = cleanText(req.body.category_name);
    const description = cleanText(req.body.description);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }
    if (categoryName.length < 2 || categoryName.length > 80) {
      return res.status(400).json({ error: 'Category name must be between 2 and 80 characters.' });
    }

    const category = await updateCategory({
      categoryId,
      categoryName,
      description,
      adminUserId: req.currentUser.user_id,
    });
    return res.json({ message: 'Category updated.', category });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }
    return next(error);
  }
}

export async function removeCategory(req, res, next) {
  try {
    const categoryId = Number(req.params.id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }

    await deleteCategory({ categoryId, adminUserId: req.currentUser.user_id });
    return res.json({ message: 'Category deleted.' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({ error: 'Cannot delete category because item reports reference it.' });
    }
    return next(error);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const result = await listAuditLogs({
      tableName: req.query.table_name || 'ALL',
      action: req.query.action || '',
      limit: req.query.limit || 50,
      offset: req.query.offset || 0,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}
