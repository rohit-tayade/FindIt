import { removeUploadedFile } from '../middleware/uploadMiddleware.js';
import {
  createItem,
  deleteOwnItem,
  getItemDetails,
  listApprovedItems,
  listUserItems,
  updateOwnItem,
} from '../models/itemModel.js';
import { isValidIsoDate, validateItemInput } from '../utils/validation.js';

export async function getExploreItems(req, res, next) {
  try {
    const dateFrom = typeof req.query.date_from === 'string' ? req.query.date_from.trim() : '';
    const dateTo = typeof req.query.date_to === 'string' ? req.query.date_to.trim() : '';
    const categoryId = typeof req.query.category_id === 'string' ? req.query.category_id.trim() : '';

    if (dateFrom && !isValidIsoDate(dateFrom)) {
      return res.status(400).json({ error: 'Invalid date_from filter. Use YYYY-MM-DD.' });
    }
    if (dateTo && !isValidIsoDate(dateTo)) {
      return res.status(400).json({ error: 'Invalid date_to filter. Use YYYY-MM-DD.' });
    }
    if (categoryId && (!Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0)) {
      return res.status(400).json({ error: 'Invalid category filter.' });
    }

    const items = await listApprovedItems({
      search: req.query.search || '',
      reportType: (req.query.report_type || '').toUpperCase(),
      categoryId,
      location: req.query.location || '',
      dateFrom,
      dateTo,
    });
    return res.json({ items });
  } catch (error) {
    return next(error);
  }
}

export async function getItemById(req, res, next) {
  try {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const item = await getItemDetails(itemId, req.currentUser || null);
    if (!item) {
      return res.status(404).json({ error: 'Item not found or not publicly available.' });
    }
    return res.json({ item });
  } catch (error) {
    return next(error);
  }
}

export async function getMyItems(req, res, next) {
  try {
    const items = await listUserItems(req.currentUser.user_id);
    return res.json({ items });
  } catch (error) {
    return next(error);
  }
}

export async function submitItemReport(req, res, next) {
  const uploadedImagePath = req.file ? `/uploads/${req.file.filename}` : null;
  try {
    const { isValid, errors, data } = validateItemInput(req.body);
    if (!isValid) {
      if (uploadedImagePath) removeUploadedFile(uploadedImagePath);
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const item = await createItem({
      userId: req.currentUser.user_id,
      itemData: data,
      imagePath: uploadedImagePath,
    });

    return res.status(201).json({
      message: 'Report submitted and queued for administrator approval.',
      item,
    });
  } catch (error) {
    if (uploadedImagePath) removeUploadedFile(uploadedImagePath);
    return next(error);
  }
}

export async function editMyItem(req, res, next) {
  const uploadedImagePath = req.file ? `/uploads/${req.file.filename}` : undefined;
  const shouldRemoveImage = req.body.remove_image === 'true' || req.body.remove_image === true;
  const nextImagePath = uploadedImagePath !== undefined ? uploadedImagePath : shouldRemoveImage ? null : undefined;
  try {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      if (uploadedImagePath) removeUploadedFile(uploadedImagePath);
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const { isValid, errors, data } = validateItemInput(req.body);
    if (!isValid) {
      if (uploadedImagePath) removeUploadedFile(uploadedImagePath);
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const { updated, replacedImagePath } = await updateOwnItem({
      itemId,
      userId: req.currentUser.user_id,
      itemData: data,
      newImagePath: nextImagePath,
    });

    if (replacedImagePath) {
      removeUploadedFile(replacedImagePath);
    }

    return res.json({ message: 'Report updated successfully.', item: updated });
  } catch (error) {
    if (uploadedImagePath) removeUploadedFile(uploadedImagePath);
    return next(error);
  }
}

export async function deleteMyItem(req, res, next) {
  try {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const deleted = await deleteOwnItem({
      itemId,
      userId: req.currentUser.user_id,
    });

    if (deleted.image_path) {
      removeUploadedFile(deleted.image_path);
    }

    return res.json({ message: 'Report deleted successfully.' });
  } catch (error) {
    return next(error);
  }
}
