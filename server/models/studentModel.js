import { query } from '../config/db.js';

export async function getStudentDashboardData(studentId) {
  const [reportStatsRes, claimStatsRes, notifRes, campusStatsRes, recentReportsRes, recentClaimsRes] =
    await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_reports,
           COUNT(*) FILTER (WHERE moderation_status = 'PENDING')::int AS pending_reports,
           COUNT(*) FILTER (WHERE moderation_status = 'APPROVED')::int AS approved_reports,
           COUNT(*) FILTER (WHERE moderation_status = 'REJECTED')::int AS rejected_reports,
           COUNT(*) FILTER (WHERE item_status = 'RECOVERED')::int AS recovered_reports
         FROM items
         WHERE user_id = $1`,
        [studentId]
      ),
      query(
        `SELECT
           COUNT(*)::int AS total_claims,
           COUNT(*) FILTER (WHERE cl.claim_status = 'PENDING')::int AS pending_claims,
           COUNT(*) FILTER (WHERE cl.claim_status = 'APPROVED')::int AS approved_claims,
           COUNT(*) FILTER (WHERE cl.claim_status = 'REJECTED')::int AS rejected_claims,
           COUNT(*) FILTER (WHERE cl.claim_status = 'APPROVED' AND i.item_status = 'RECOVERED')::int AS recovered_claims
         FROM claims cl
         INNER JOIN items i ON i.item_id = cl.item_id
         WHERE cl.claimant_id = $1`,
        [studentId]
      ),
      query(
        `SELECT COUNT(*)::int AS unread_notifications
         FROM notifications
         WHERE user_id = $1 AND is_read = FALSE`,
        [studentId]
      ),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE report_type = 'LOST' AND moderation_status = 'APPROVED' AND item_status IN ('OPEN', 'CLAIM_PENDING'))::int AS campus_open_lost,
           COUNT(*) FILTER (WHERE report_type = 'FOUND' AND moderation_status = 'APPROVED' AND item_status IN ('OPEN', 'CLAIM_PENDING'))::int AS campus_open_found,
           COUNT(*) FILTER (WHERE item_status = 'RECOVERED')::int AS campus_recovered
         FROM items`
      ),
      query(
        `SELECT i.item_id, i.item_name, i.report_type, i.location, i.item_date,
                i.moderation_status, i.item_status, i.created_at, c.category_name
         FROM items i
         INNER JOIN categories c ON c.category_id = i.category_id
         WHERE i.user_id = $1
         ORDER BY i.created_at DESC
         LIMIT 5`,
        [studentId]
      ),
      query(
        `SELECT cl.claim_id, cl.item_id, cl.claim_status, cl.admin_remark, cl.created_at,
                i.item_name, i.item_status, c.category_name
         FROM claims cl
         INNER JOIN items i ON i.item_id = cl.item_id
         INNER JOIN categories c ON c.category_id = i.category_id
         WHERE cl.claimant_id = $1
         ORDER BY cl.created_at DESC
         LIMIT 5`,
        [studentId]
      ),
    ]);

  return {
    stats: {
      reports: reportStatsRes.rows[0],
      claims: claimStatsRes.rows[0],
      unread_notifications: notifRes.rows[0].unread_notifications,
      campus: campusStatsRes.rows[0],
    },
    recentReports: recentReportsRes.rows,
    recentClaims: recentClaimsRes.rows,
  };
}
