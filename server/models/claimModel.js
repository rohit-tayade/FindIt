import { query, withTransaction } from '../config/db.js';
import { canSubmitClaimOnItem, canTransitionClaimStatus } from '../utils/workflows.js';

export async function createClaim({ claimantId, itemId, claimDescription, evidenceDescription }) {
  return withTransaction(async (client) => {
    const itemRes = await client.query(`SELECT * FROM items WHERE item_id = $1 FOR UPDATE`, [itemId]);
    const item = itemRes.rows[0];

    const check = canSubmitClaimOnItem(item, claimantId);
    if (!check.allowed) {
      const err = new Error(check.reason);
      err.statusCode = item ? 400 : 404;
      throw err;
    }

    const dupRes = await client.query(
      `SELECT claim_id FROM claims
       WHERE item_id = $1 AND claimant_id = $2 AND claim_status IN ('PENDING', 'APPROVED')`,
      [itemId, claimantId]
    );
    if (dupRes.rows[0]) {
      const err = new Error('You already have an active claim for this item.');
      err.statusCode = 409;
      throw err;
    }

    const claimRes = await client.query(
      `INSERT INTO claims (item_id, claimant_id, claim_description, evidence_description, claim_status)
       VALUES ($1, $2, $3, $4, 'PENDING')
       RETURNING *`,
      [itemId, claimantId, claimDescription, evidenceDescription]
    );
    const createdClaim = claimRes.rows[0];

    if (item.item_status === 'OPEN') {
      await client.query(`UPDATE items SET item_status = 'CLAIM_PENDING' WHERE item_id = $1`, [itemId]);
    }

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
       VALUES
         ($1, 'New Ownership Claim Submitted', $2, $3, $4),
         ($5, 'Claim Submitted', $6, $3, $4)`,
      [
        item.user_id,
        `A student submitted an ownership claim for "${item.item_name}". An administrator will review the evidence.`,
        itemId,
        createdClaim.claim_id,
        claimantId,
        `Your claim for "${item.item_name}" has been submitted for administrator verification.`,
      ]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
       SELECT user_id, 'New Ownership Claim Awaiting Review', $1, $2, $3
       FROM users
       WHERE role = 'ADMIN' AND account_status = 'ACTIVE'`,
      [
        `A new ownership claim for "${item.item_name}" requires administrator verification.`,
        itemId,
        createdClaim.claim_id,
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, new_data)
       VALUES ($1, $1, 'SUBMIT_CLAIM', 'claims', $2, $3::jsonb)`,
      [claimantId, createdClaim.claim_id, JSON.stringify({ item_id: itemId, claim_status: 'PENDING' })]
    );

    return createdClaim;
  });
}

export async function listUserClaims(claimantId) {
  const { rows } = await query(
    `SELECT cl.*, i.item_name, i.report_type, i.location, i.item_date,
            i.item_status, i.image_path, c.category_name
     FROM claims cl
     INNER JOIN items i ON i.item_id = cl.item_id
     INNER JOIN categories c ON c.category_id = i.category_id
     WHERE cl.claimant_id = $1
     ORDER BY cl.created_at DESC`,
    [claimantId]
  );
  return rows;
}

export async function cancelOwnClaim({ claimId, userId }) {
  return withTransaction(async (client) => {
    const claimRes = await client.query(
      `SELECT cl.*, i.item_name, i.item_status, i.user_id AS reporter_id
       FROM claims cl
       INNER JOIN items i ON i.item_id = cl.item_id
       WHERE cl.claim_id = $1
       FOR UPDATE OF cl`,
      [claimId]
    );
    const claim = claimRes.rows[0];
    if (!claim) {
      const err = new Error('Claim not found.');
      err.statusCode = 404;
      throw err;
    }
    if (Number(claim.claimant_id) !== Number(userId)) {
      const err = new Error('You can only cancel your own claims.');
      err.statusCode = 403;
      throw err;
    }
    if (!canTransitionClaimStatus(claim.claim_status, 'CANCELLED')) {
      const err = new Error(`Only pending claims can be cancelled (current status: ${claim.claim_status}).`);
      err.statusCode = 400;
      throw err;
    }

    const { rows } = await client.query(
      `UPDATE claims SET claim_status = 'CANCELLED' WHERE claim_id = $1 RETURNING *`,
      [claimId]
    );

    const remainingRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM claims
       WHERE item_id = $1 AND claim_status IN ('PENDING', 'APPROVED')`,
      [claim.item_id]
    );

    if (remainingRes.rows[0].count === 0 && claim.item_status === 'CLAIM_PENDING') {
      await client.query(`UPDATE items SET item_status = 'OPEN' WHERE item_id = $1`, [claim.item_id]);
    }

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
       VALUES ($1, 'Claim Cancelled', $2, $3, $4)`,
      [
        userId,
        `Your claim for "${claim.item_name}" was cancelled.`,
        claim.item_id,
        claimId,
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $1, 'CANCEL_CLAIM', 'claims', $2, $3::jsonb, $4::jsonb)`,
      [
        userId,
        claimId,
        JSON.stringify({ claim_status: claim.claim_status }),
        JSON.stringify({ claim_status: 'CANCELLED' }),
      ]
    );

    return rows[0];
  });
}

export async function adminListClaims({ status = '', search = '' }) {
  const conditions = [];
  const params = [];

  if (status && status !== 'ALL') {
    params.push(status);
    conditions.push(`claim_status = $${params.length}`);
  }
  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(item_name ILIKE $${idx} OR claimant_name ILIKE $${idx} OR claimant_college_id ILIKE $${idx} OR reporter_name ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT * FROM v_claim_review_details ${whereClause} ORDER BY created_at DESC`,
    params
  );
  return rows;
}

export async function adminReviewClaim({ claimId, decision, adminRemark, adminUserId }) {
  return withTransaction(async (client) => {
    const claimRes = await client.query(
      `SELECT cl.*, i.item_name, i.item_status, i.moderation_status, i.user_id AS reporter_id
       FROM claims cl
       INNER JOIN items i ON i.item_id = cl.item_id
       WHERE cl.claim_id = $1
       FOR UPDATE OF cl, i`,
      [claimId]
    );
    const claim = claimRes.rows[0];
    if (!claim) {
      const err = new Error('Claim not found.');
      err.statusCode = 404;
      throw err;
    }
    if (!canTransitionClaimStatus(claim.claim_status, decision)) {
      const err = new Error(`Cannot change claim from ${claim.claim_status} to ${decision}.`);
      err.statusCode = 400;
      throw err;
    }

    if (decision === 'APPROVED') {
      if (claim.moderation_status !== 'APPROVED') {
        const err = new Error('Cannot approve a claim for a report that is not approved.');
        err.statusCode = 400;
        throw err;
      }
      if (claim.item_status === 'RECOVERED' || claim.item_status === 'CLOSED') {
        const err = new Error(`Cannot approve a claim when item status is ${claim.item_status}.`);
        err.statusCode = 400;
        throw err;
      }
      const existingApprovedRes = await client.query(
        `SELECT claim_id FROM claims
         WHERE item_id = $1 AND claim_status = 'APPROVED' AND claim_id <> $2
         LIMIT 1`,
        [claim.item_id, claimId]
      );
      if (existingApprovedRes.rows[0]) {
        const err = new Error('Another ownership claim has already been approved for this item.');
        err.statusCode = 409;
        throw err;
      }
    }

    const { rows } = await client.query(
      `UPDATE claims
       SET claim_status = $1, admin_remark = $2, reviewed_by = $3, reviewed_at = NOW()
       WHERE claim_id = $4
       RETURNING *`,
      [decision, adminRemark || null, adminUserId, claimId]
    );
    const updated = rows[0];

    if (decision === 'APPROVED') {
      // Keep item in CLAIM_PENDING until physical handover is confirmed by Admin
      await client.query(
        `UPDATE items SET item_status = 'CLAIM_PENDING' WHERE item_id = $1 AND item_status = 'OPEN'`,
        [claim.item_id]
      );

      // Automatically close competing pending claims for the same item
      const competingRes = await client.query(
        `UPDATE claims
         SET claim_status = 'REJECTED',
             admin_remark = 'Another ownership claim for this item was verified and approved.',
             reviewed_by = $3,
             reviewed_at = NOW()
         WHERE item_id = $1 AND claim_id <> $2 AND claim_status = 'PENDING'
         RETURNING claim_id, claimant_id`,
        [claim.item_id, claimId, adminUserId]
      );

      for (const competing of competingRes.rows) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
           VALUES ($1, 'Claim Closed — Another Claim Approved', $2, $3, $4)`,
          [
            competing.claimant_id,
            `Your pending claim for "${claim.item_name}" was closed because another ownership claim was verified and approved.`,
            claim.item_id,
            competing.claim_id,
          ]
        );

        await client.query(
          `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
           VALUES ($1, $2, 'AUTO_REJECT_COMPETING_CLAIM', 'claims', $3, $4::jsonb, $5::jsonb)`,
          [
            competing.claimant_id,
            adminUserId,
            competing.claim_id,
            JSON.stringify({ claim_status: 'PENDING' }),
            JSON.stringify({ claim_status: 'REJECTED', approved_claim_id: claimId }),
          ]
        );
      }
    } else if (decision === 'REJECTED') {
      const remainingRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM claims
         WHERE item_id = $1 AND claim_status IN ('PENDING', 'APPROVED')`,
        [claim.item_id]
      );
      if (remainingRes.rows[0].count === 0 && claim.item_status === 'CLAIM_PENDING') {
        await client.query(`UPDATE items SET item_status = 'OPEN' WHERE item_id = $1`, [claim.item_id]);
      }
    }

    const claimantTitle = decision === 'APPROVED' ? 'Claim Approved' : 'Claim Rejected';
    const claimantMsg =
      decision === 'APPROVED'
        ? `Your claim for "${claim.item_name}" was approved. Please complete handover verification with the campus desk so it can be marked recovered.${adminRemark ? ` Note: ${adminRemark}` : ''}`
        : `Your claim for "${claim.item_name}" was rejected.${adminRemark ? ` Remark: ${adminRemark}` : ''}`;

    await client.query(
      `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [claim.claimant_id, claimantTitle, claimantMsg, claim.item_id, claimId]
    );

    if (decision === 'APPROVED') {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, related_item_id, related_claim_id)
         VALUES ($1, 'Claim Approved for Your Found Item', $2, $3, $4)`,
        [
          claim.reporter_id,
          `A claim for "${claim.item_name}" has been approved by administration. Handover verification is the final step.`,
          claim.item_id,
          claimId,
        ]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (user_id, performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, $2, $3, 'claims', $4, $5::jsonb, $6::jsonb)`,
      [
        claim.claimant_id,
        adminUserId,
        `REVIEW_CLAIM_${decision}`,
        claimId,
        JSON.stringify({ claim_status: claim.claim_status }),
        JSON.stringify({ claim_status: decision, admin_remark: adminRemark || null }),
      ]
    );

    return updated;
  });
}
