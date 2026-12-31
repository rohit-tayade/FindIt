import { query, withTransaction } from '../config/db.js';
import { sanitizePublicItem } from '../utils/validation.js';
import {
  canStudentDeleteItem,
  canStudentEditItem,
  canTransitionItemStatus,
  canTransitionModerationStatus,
} from '../utils/workflows.js';

export async function listApprovedItems({
  search = '',
  reportType = '',
  categoryId = '',
  location = '',
  dateFrom = '',
  dateTo = '',
}) {
  const conditions = [`moderation_status = 'APPROVED'`];
  const params = [];

  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(item_name ILIKE $${idx} OR description ILIKE $${idx} OR location ILIKE $${idx})`);
  }

  if (reportType === 'LOST' || reportType === 'FOUND') {
    params.push(reportType);
    conditions.push(`report_type = $${params.length}`);
  }

  const parsedCategoryId = Number(categoryId);
  if (categoryId && Number.isInteger(parsedCategoryId) && parsedCategoryId > 0) {
    params.push(parsedCategoryId);
    conditions.push(`category_id = $${params.length}`);
  }

  if (location.trim()) {
    params.push(`%${location.trim()}%`);
    conditions.push(`location ILIKE $${params.length}`);
  }

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`item_date >= $${params.length}`);
  }

  if (dateTo) {
    params.push(dateTo);
    conditions.push(`item_date <= $${params.length}`);
  }

  const { rows } = await query(
    `SELECT *
     FROM v_approved_public_items
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC`,
    params
  );

  return rows.map(sanitizePublicItem);
}

export async function getItemDetails(itemId, viewerUser = null) {
  const { rows } = await query(
    `SELECT i.*, c.category_name,
            u.full_name AS reporter_name,
            u.department AS reporter_department,
            u.college_id AS reporter_college_id,
            u.account_status AS reporter_account_status
     FROM items i
     INNER JOIN categories c ON c.category_id = i.category_id
     INNER JOIN users u ON u.user_id = i.user_id
     WHERE i.item_id = $1`,
    [itemId]
  );

  const item = rows[0];
  if (!item) return null;

  const isAdmin = viewerUser?.role === 'ADMIN';
  const isOwner = viewerUser && Number(viewerUser.user_id) === Number(item.user_id);

  if (!isAdmin && !isOwner && (item.moderation_status !== 'APPROVED' || item.reporter_account_status !== 'ACTIVE')) {
    return null;
  }

  const { rows: claimCountRows } = await query(
    `SELECT COUNT(*)::int AS active_claim_count
     FROM claims
     WHERE item_id = $1 AND claim_status IN ('PENDING', 'APPROVED')`,
    [itemId]
  );

  const publicData = sanitizePublicItem(item);
  publicData.active_claim_count = claimCountRows[0].active_claim_count;

  if (isOwner || isAdmin) {
    publicData.moderation_reason = item.moderation_reason;
  }
  if (isAdmin) {
    publicData.reporter_college_id = item.reporter_college_id;
  }

  return publicData;
}

export async function listUserItems(userId) {
  const { rows } = await query(
    `SELECT i.*, c.category_name,
            (SELECT COUNT(*) FROM claims cl WHERE cl.item_id = i.item_id AND cl.claim_status IN ('PENDING', 'APPROVED'))::int AS active_claim_count
     FROM items i
     INNER JOIN categories c ON c.category_id = i.category_id
     WHERE i.user_id = $1
     ORDER BY i.created_at DESC`,
    [userId]
  );
  return rows;
}

export async function createItem({ userId, itemData, imagePath }) {
  return withTransaction(async (client) => {
    const catCheck = await client.query(
      `SELECT category_id FROM categories WHERE category_id = $1`,
      [itemData.category_id]
    );
    if (!catCheck.rows[0]) {
      const err = new Error('Selected category does not exist.');
      err.statusCode = 400;
      throw err;
    }

    const { rows } = await client.query(
      `INSERT INTO items (
         user_id, category_id, item_name, description, report_type,
         location, item_date, image_path, moderation_status, item_status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING', 'OPEN')
       RETURNING *`,
      [
        userId,
        itemData.category_id,
        itemData.item_name,
        itemData.description,
        itemData.report_type,
        itemData.location,
        itemData.item_date,
        imagePath || null,
      ]
    );

    const created = rows[0];

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id)
       VALUES ($1, 'Report Submitted for Review', $2, $3)`,
      [
        userId,
        `Your ${created.report_type.toLowerCase()} report for "${created.item_name}" has been submitted and is awaiting administrator review.`,
        created.item_id,
      ]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id)
       SELECT user_id, 'New Report Awaiting Moderation', $1, $2
       FROM users
       WHERE role = 'ADMIN' AND account_status = 'ACTIVE'`,
      [
        `A ${created.report_type.toLowerCase()} report for "${created.item_name}" was submitted and is awaiting moderation.`,
        created.item_id,
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, new_data)
       VALUES ($1, $1, 'CREATE_ITEM', 'items', $2, $3::jsonb)`,
      [
        userId,
        created.item_id,
        JSON.stringify({
          item_name: created.item_name,
          report_type: created.report_type,
          category_id: created.category_id,
          moderation_status: created.moderation_status,
          item_status: created.item_status,
        }),
      ]
    );

    return created;
  });
}

export async function updateOwnItem({ itemId, userId, itemData, newImagePath }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(`SELECT * FROM items WHERE item_id = $1 FOR UPDATE`, [itemId]);
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Item report not found.');
      err.statusCode = 404;
      throw err;
    }
    if (Number(existing.user_id) !== Number(userId)) {
      const err = new Error('You can only edit your own item reports.');
      err.statusCode = 403;
      throw err;
    }

    const catCheck = await client.query(
      `SELECT category_id FROM categories WHERE category_id = $1`,
      [itemData.category_id]
    );
    if (!catCheck.rows[0]) {
      const err = new Error('Selected category does not exist.');
      err.statusCode = 400;
      throw err;
    }

    const claimCountRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM claims WHERE item_id = $1 AND claim_status IN ('PENDING', 'APPROVED')`,
      [itemId]
    );
    const check = canStudentEditItem(existing, claimCountRes.rows[0].count);
    if (!check.allowed) {
      const err = new Error(check.reason);
      err.statusCode = 400;
      throw err;
    }

    const imagePathToSave = newImagePath !== undefined ? newImagePath : existing.image_path;

    // Any edit to a report queues it as PENDING for administrator review before public visibility
    const nextModerationStatus = 'PENDING';

    const { rows } = await client.query(
      `UPDATE items
       SET category_id = $1, item_name = $2, description = $3, report_type = $4,
           location = $5, item_date = $6, image_path = $7, moderation_status = $8, moderation_reason = NULL
       WHERE item_id = $9
       RETURNING *`,
      [
        itemData.category_id,
        itemData.item_name,
        itemData.description,
        itemData.report_type,
        itemData.location,
        itemData.item_date,
        imagePathToSave,
        nextModerationStatus,
        itemId,
      ]
    );
    const updated = rows[0];

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $1, 'UPDATE_OWN_ITEM', 'items', $2, $3::jsonb, $4::jsonb)`,
      [
        userId,
        itemId,
        JSON.stringify({
          item_name: existing.item_name,
          report_type: existing.report_type,
          moderation_status: existing.moderation_status,
        }),
        JSON.stringify({
          item_name: updated.item_name,
          report_type: updated.report_type,
          moderation_status: updated.moderation_status,
        }),
      ]
    );

    if (existing.moderation_status === 'APPROVED') {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, related_item_id)
         SELECT user_id, 'Edited Report Awaiting Re-Moderation', $1, $2
         FROM users
         WHERE role = 'ADMIN' AND account_status = 'ACTIVE'`,
        [
          `The previously approved report "${updated.item_name}" was edited by the student and requires re-moderation.`,
          itemId,
        ]
      );
    }

    return {
      updated,
      replacedImagePath:
        newImagePath !== undefined && existing.image_path && newImagePath !== existing.image_path
          ? existing.image_path
          : null,
    };
  });
}

export async function deleteOwnItem({ itemId, userId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(`SELECT * FROM items WHERE item_id = $1`, [itemId]);
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Item report not found.');
      err.statusCode = 404;
      throw err;
    }
    if (Number(existing.user_id) !== Number(userId)) {
      const err = new Error('You can only delete your own item reports.');
      err.statusCode = 403;
      throw err;
    }

    const claimCountRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM claims WHERE item_id = $1 AND claim_status IN ('PENDING', 'APPROVED')`,
      [itemId]
    );
    const check = canStudentDeleteItem(existing, claimCountRes.rows[0].count);
    if (!check.allowed) {
      const err = new Error(check.reason);
      err.statusCode = 409;
      throw err;
    }

    await client.query(`DELETE FROM claims WHERE item_id = $1`, [itemId]);
    await client.query(`DELETE FROM items WHERE item_id = $1`, [itemId]);

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data)
       VALUES ($1, $1, 'DELETE_OWN_ITEM', 'items', $2, $3::jsonb)`,
      [userId, itemId, JSON.stringify({ item_name: existing.item_name, report_type: existing.report_type })]
    );

    return existing;
  });
}

export async function adminListAllItems({ search = '', moderationStatus = '', itemStatus = '', reportType = '' }) {
  const conditions = [];
  const params = [];

  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(i.item_name ILIKE $${idx} OR i.location ILIKE $${idx} OR u.full_name ILIKE $${idx} OR u.college_id ILIKE $${idx})`);
  }
  if (moderationStatus && moderationStatus !== 'ALL') {
    params.push(moderationStatus);
    conditions.push(`i.moderation_status = $${params.length}`);
  }
  if (itemStatus && itemStatus !== 'ALL') {
    params.push(itemStatus);
    conditions.push(`i.item_status = $${params.length}`);
  }
  if (reportType && reportType !== 'ALL') {
    params.push(reportType);
    conditions.push(`i.report_type = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await query(
    `SELECT i.*, c.category_name,
            u.full_name AS reporter_name,
            u.college_id AS reporter_college_id,
            u.department AS reporter_department,
            (SELECT COUNT(*) FROM claims cl WHERE cl.item_id = i.item_id)::int AS claim_count
     FROM items i
     INNER JOIN categories c ON c.category_id = i.category_id
     INNER JOIN users u ON u.user_id = i.user_id
     ${whereClause}
     ORDER BY i.created_at DESC`,
    params
  );

  return rows;
}

export async function adminGetItemDetail(itemId) {
  const { rows: itemRows } = await query(
    `SELECT i.*, c.category_name,
            u.full_name AS reporter_name,
            u.college_id AS reporter_college_id,
            u.enrollment_number AS reporter_enrollment_number,
            u.department AS reporter_department,
            u.academic_year AS reporter_academic_year,
            u.college_email AS reporter_email,
            u.mobile AS reporter_mobile,
            u.account_status AS reporter_account_status
     FROM items i
     INNER JOIN categories c ON c.category_id = i.category_id
     INNER JOIN users u ON u.user_id = i.user_id
     WHERE i.item_id = $1`,
    [itemId]
  );

  const item = itemRows[0] || null;
  if (!item) return null;

  const [claimsRes, historyRes] = await Promise.all([
    query(
      `SELECT cl.claim_id, cl.item_id, cl.claimant_id, cl.claim_description,
              cl.evidence_description, cl.claim_status, cl.admin_remark,
              cl.reviewed_by, cl.reviewed_at,
              cl.created_at, cl.updated_at,
              u.full_name AS claimant_name,
              u.college_id AS claimant_college_id,
              u.enrollment_number AS claimant_enrollment_number,
              u.department AS claimant_department,
              u.college_email AS claimant_email,
              reviewer.full_name AS reviewer_name,
              reviewer.college_id AS reviewer_college_id
       FROM claims cl
       INNER JOIN users u ON u.user_id = cl.claimant_id
       LEFT JOIN users reviewer ON reviewer.user_id = cl.reviewed_by
       WHERE cl.item_id = $1
       ORDER BY cl.created_at DESC`,
      [itemId]
    ),
    query(
      `SELECT a.audit_id, a.action, a.old_data, a.new_data, a.created_at,
              actor.full_name AS actor_name,
              actor.college_id AS actor_college_id,
              actor.role AS actor_role
       FROM audit_logs a
       LEFT JOIN users actor ON actor.user_id = a.performed_by
       WHERE a.table_name = 'items' AND a.record_id = $1
       ORDER BY a.created_at DESC`,
      [itemId]
    ),
  ]);

  return {
    item,
    claims: claimsRes.rows,
    history: historyRes.rows,
  };
}

export async function adminModerateItem({ itemId, nextModerationStatus, reason, adminUserId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(`SELECT * FROM items WHERE item_id = $1 FOR UPDATE`, [itemId]);
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Item report not found.');
      err.statusCode = 404;
      throw err;
    }
    if (nextModerationStatus === 'REJECTED' && existing.item_status === 'RECOVERED') {
      const err = new Error('Recovered items cannot be rejected after confirmed handover.');
      err.statusCode = 400;
      throw err;
    }
    if (!canTransitionModerationStatus(existing.moderation_status, nextModerationStatus)) {
      const err = new Error(`Cannot transition moderation status from ${existing.moderation_status} to ${nextModerationStatus}.`);
      err.statusCode = 400;
      throw err;
    }

    const { rows } = await client.query(
      `UPDATE items
       SET moderation_status = $1, moderation_reason = $2
       WHERE item_id = $3
       RETURNING *`,
      [nextModerationStatus, reason || null, itemId]
    );
    const updated = rows[0];

    if (nextModerationStatus === 'REJECTED') {
      const pendingClaimsRes = await client.query(
        `UPDATE claims
         SET claim_status = 'REJECTED',
             admin_remark = 'Associated item report was rejected by administration.',
             reviewed_by = $2,
             reviewed_at = NOW()
         WHERE item_id = $1 AND claim_status = 'PENDING'
         RETURNING claim_id, claimant_id`,
        [itemId, adminUserId]
      );

      for (const claim of pendingClaimsRes.rows) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
           VALUES ($1, 'Claim Closed', $2, $3, $4)`,
          [
            claim.claimant_id,
            `Your pending claim for "${existing.item_name}" was closed because the item report was rejected by administration.`,
            itemId,
            claim.claim_id,
          ]
        );
      }

      if (existing.item_status === 'CLAIM_PENDING') {
        await client.query(`UPDATE items SET item_status = 'OPEN' WHERE item_id = $1`, [itemId]);
        updated.item_status = 'OPEN';
      }
    }

    const title = nextModerationStatus === 'APPROVED' ? 'Report Approved' : 'Report Rejected';
    const message =
      nextModerationStatus === 'APPROVED'
        ? `Your ${existing.report_type.toLowerCase()} report for "${existing.item_name}" is now visible on FindIt Explore.`
        : `Your report for "${existing.item_name}" was rejected.${reason ? ` Reason: ${reason}` : ''}`;

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id)
       VALUES ($1, $2, $3, $4)`,
      [existing.user_id, title, message, itemId]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $2, $3, 'items', $4, $5::jsonb, $6::jsonb)`,
      [
        existing.user_id,
        adminUserId,
        `MODERATE_ITEM_${nextModerationStatus}`,
        itemId,
        JSON.stringify({ moderation_status: existing.moderation_status, moderation_reason: existing.moderation_reason }),
        JSON.stringify({ moderation_status: updated.moderation_status, moderation_reason: updated.moderation_reason }),
      ]
    );

    return updated;
  });
}

export async function adminMarkItemRecovered({ itemId, adminUserId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(`SELECT * FROM items WHERE item_id = $1 FOR UPDATE`, [itemId]);
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Item report not found.');
      err.statusCode = 404;
      throw err;
    }
    if (existing.moderation_status !== 'APPROVED') {
      const err = new Error('Only approved items can be marked as recovered.');
      err.statusCode = 400;
      throw err;
    }
    if (!canTransitionItemStatus(existing.item_status, 'RECOVERED')) {
      const err = new Error(`Item cannot transition from ${existing.item_status} to RECOVERED.`);
      err.statusCode = 400;
      throw err;
    }

    const { rows } = await client.query(
      `UPDATE items SET item_status = 'RECOVERED' WHERE item_id = $1 RETURNING *`,
      [itemId]
    );
    const updated = rows[0];

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id)
       VALUES ($1, 'Item Recovered', $2, $3)`,
      [
        existing.user_id,
        `Handover confirmed: "${existing.item_name}" has been marked as RECOVERED.`,
        itemId,
      ]
    );

    const approvedClaimsRes = await client.query(
      `SELECT claim_id, claimant_id FROM claims WHERE item_id = $1 AND claim_status = 'APPROVED'`,
      [itemId]
    );

    for (const claim of approvedClaimsRes.rows) {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
         VALUES ($1, 'Item Handover Completed', $2, $3, $4)`,
        [
          claim.claimant_id,
          `Handover completed: "${existing.item_name}" has been marked RECOVERED.`,
          itemId,
          claim.claim_id,
        ]
      );
    }

    const rejectedPendingRes = await client.query(
      `UPDATE claims
       SET claim_status = 'REJECTED',
           admin_remark = 'Item handover was completed to the verified owner.',
           reviewed_by = $2,
           reviewed_at = NOW()
       WHERE item_id = $1 AND claim_status = 'PENDING'
       RETURNING claim_id, claimant_id`,
      [itemId, adminUserId]
    );

    for (const claim of rejectedPendingRes.rows) {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
         VALUES ($1, 'Claim Closed After Handover', $2, $3, $4)`,
        [
          claim.claimant_id,
          `Your pending claim for "${existing.item_name}" was closed because the item was handed over and marked RECOVERED.`,
          itemId,
          claim.claim_id,
        ]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $2, 'MARK_ITEM_RECOVERED', 'items', $3, $4::jsonb, $5::jsonb)`,
      [
        existing.user_id,
        adminUserId,
        itemId,
        JSON.stringify({ item_status: existing.item_status }),
        JSON.stringify({ item_status: 'RECOVERED' }),
      ]
    );

    return updated;
  });
}

export async function adminUpdateItemStatus({ itemId, nextItemStatus, adminUserId }) {
  if (nextItemStatus === 'RECOVERED') {
    return adminMarkItemRecovered({ itemId, adminUserId });
  }

  return withTransaction(async (client) => {
    const existingRes = await client.query(`SELECT * FROM items WHERE item_id = $1 FOR UPDATE`, [itemId]);
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Item report not found.');
      err.statusCode = 404;
      throw err;
    }
    if (!canTransitionItemStatus(existing.item_status, nextItemStatus)) {
      const err = new Error(`Invalid item status transition from ${existing.item_status} to ${nextItemStatus}.`);
      err.statusCode = 400;
      throw err;
    }

    const { rows } = await client.query(
      `UPDATE items SET item_status = $1 WHERE item_id = $2 RETURNING *`,
      [nextItemStatus, itemId]
    );

    if (nextItemStatus === 'CLOSED') {
      const closedClaimsRes = await client.query(
        `UPDATE claims
         SET claim_status = 'REJECTED',
             admin_remark = 'Item report was closed by administration.',
             reviewed_by = $2,
             reviewed_at = NOW()
         WHERE item_id = $1 AND claim_status = 'PENDING'
         RETURNING claim_id, claimant_id`,
        [itemId, adminUserId]
      );

      for (const claim of closedClaimsRes.rows) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
           VALUES ($1, 'Claim Closed', $2, $3, $4)`,
          [
            claim.claimant_id,
            `Your pending claim for "${existing.item_name}" was closed because the item report was closed by administration.`,
            itemId,
            claim.claim_id,
          ]
        );
      }
    }

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id)
       VALUES ($1, 'Report Status Updated', $2, $3)`,
      [
        existing.user_id,
        `Your report for "${existing.item_name}" was updated to ${nextItemStatus} by campus administration.`,
        itemId,
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $2, $3, 'items', $4, $5::jsonb, $6::jsonb)`,
      [
        existing.user_id,
        adminUserId,
        `UPDATE_ITEM_STATUS_${nextItemStatus}`,
        itemId,
        JSON.stringify({ item_status: existing.item_status }),
        JSON.stringify({ item_status: nextItemStatus }),
      ]
    );

    return rows[0];
  });
}
