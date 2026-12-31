import { query } from '../config/db.js';

const ALLOWED_AUDIT_TABLES = new Set(['users', 'items', 'claims', 'categories']);

export async function getOverviewStats() {
  const [userStatsRes, itemStatsRes, claimStatsRes, categorySummaryRes, recentActivityRes] =
    await Promise.all([
      query(
        `SELECT
           COUNT(*) FILTER (WHERE role = 'STUDENT')::int AS total_students,
           COUNT(*) FILTER (WHERE role = 'STUDENT' AND account_status = 'PENDING')::int AS pending_students,
           COUNT(*) FILTER (WHERE role = 'STUDENT' AND account_status = 'ACTIVE')::int AS active_students,
           COUNT(*) FILTER (WHERE role = 'STUDENT' AND account_status = 'REJECTED')::int AS rejected_students,
           COUNT(*) FILTER (WHERE role = 'STUDENT' AND account_status = 'SUSPENDED')::int AS suspended_students,
           COUNT(*) FILTER (WHERE role = 'STUDENT' AND account_status = 'DEACTIVATED')::int AS deactivated_students
         FROM users`
      ),
      query(
        `SELECT
           COUNT(*)::int AS total_reports,
           COUNT(*) FILTER (WHERE moderation_status = 'PENDING')::int AS pending_moderation,
           COUNT(*) FILTER (WHERE moderation_status = 'APPROVED')::int AS approved_reports,
           COUNT(*) FILTER (WHERE moderation_status = 'REJECTED')::int AS rejected_reports,
           COUNT(*) FILTER (WHERE report_type = 'LOST' AND moderation_status = 'APPROVED')::int AS active_lost,
           COUNT(*) FILTER (WHERE report_type = 'FOUND' AND moderation_status = 'APPROVED')::int AS active_found,
           COUNT(*) FILTER (WHERE item_status = 'OPEN')::int AS open_items,
           COUNT(*) FILTER (WHERE item_status = 'CLAIM_PENDING')::int AS claim_pending_items,
           COUNT(*) FILTER (WHERE item_status = 'RECOVERED')::int AS recovered_items,
           COUNT(*) FILTER (WHERE item_status = 'CLOSED')::int AS closed_items
         FROM items`
      ),
      query(
        `SELECT
           COUNT(*)::int AS total_claims,
           COUNT(*) FILTER (WHERE claim_status = 'PENDING')::int AS pending_claims,
           COUNT(*) FILTER (WHERE claim_status = 'APPROVED')::int AS approved_claims,
           COUNT(*) FILTER (WHERE claim_status = 'REJECTED')::int AS rejected_claims,
           COUNT(*) FILTER (WHERE claim_status = 'CANCELLED')::int AS cancelled_claims
         FROM claims`
      ),
      query(`SELECT * FROM v_category_item_summary ORDER BY total_reports DESC, category_name ASC`),
      query(
        `SELECT a.audit_id, a.action, a.table_name, a.record_id, a.old_data, a.new_data, a.created_at,
                actor.full_name AS actor_name,
                actor.college_id AS actor_college_id,
                actor.role AS actor_role,
                target.full_name AS target_name,
                target.college_id AS target_college_id
         FROM audit_logs a
         LEFT JOIN users actor ON actor.user_id = a.performed_by
         LEFT JOIN users target ON target.user_id = a.user_id
         ORDER BY a.created_at DESC
         LIMIT 10`
      ),
    ]);

  return {
    users: userStatsRes.rows[0],
    items: itemStatsRes.rows[0],
    claims: claimStatsRes.rows[0],
    categories: categorySummaryRes.rows,
    recent_activity: recentActivityRes.rows,
  };
}

export async function listAuditLogs({ tableName = 'ALL', action = '', limit = 50, offset = 0 }) {
  const conditions = [];
  const params = [];

  const normalizedTable = String(tableName || 'ALL').trim();
  if (normalizedTable && normalizedTable !== 'ALL') {
    if (!ALLOWED_AUDIT_TABLES.has(normalizedTable)) {
      const err = new Error('Invalid audit log table filter.');
      err.statusCode = 400;
      throw err;
    }
    params.push(normalizedTable);
    conditions.push(`a.table_name = $${params.length}`);
  }

  if (String(action || '').trim()) {
    params.push(`%${String(action).trim()}%`);
    conditions.push(`a.action ILIKE $${params.length}`);
  }

  const parsedLimit = Number.parseInt(limit, 10);
  const safeLimit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 250) : 50;

  const parsedOffset = Number.parseInt(offset, 10);
  const safeOffset = Number.isInteger(parsedOffset) && parsedOffset >= 0 ? parsedOffset : 0;

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const filterParams = [...params];

  params.push(safeLimit);
  const limitIdx = params.length;
  params.push(safeOffset);
  const offsetIdx = params.length;

  const [countRes, rowsRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM audit_logs a ${whereClause}`, filterParams),
    query(
      `SELECT a.audit_id, a.user_id, a.performed_by, a.action, a.table_name,
              a.record_id, a.old_data, a.new_data, a.created_at,
              actor.full_name AS actor_name,
              actor.college_id AS actor_college_id,
              actor.role AS actor_role,
              target.full_name AS target_name,
              target.college_id AS target_college_id
       FROM audit_logs a
       LEFT JOIN users actor ON actor.user_id = a.performed_by
       LEFT JOIN users target ON target.user_id = a.user_id
       ${whereClause}
       ORDER BY a.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params
    ),
  ]);

  return {
    logs: rowsRes.rows,
    total: countRes.rows[0]?.total || 0,
    limit: safeLimit,
    offset: safeOffset,
  };
}
