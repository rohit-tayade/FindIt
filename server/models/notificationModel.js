import { query } from '../config/db.js';

export async function listUserNotifications(userId, limit = 40) {
  const { rows } = await query(
    `SELECT notification_id, user_id, title, message, related_item_id,
            related_claim_id, is_read, created_at
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [userId, limit]
  );

  const unreadRes = await query(
    `SELECT COUNT(*)::int AS unread_count
     FROM notifications
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );

  return {
    notifications: rows,
    unreadCount: unreadRes.rows[0].unread_count,
  };
}

export async function markNotificationRead(notificationId, userId) {
  const { rows } = await query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE notification_id = $1 AND user_id = $2
     RETURNING *`,
    [notificationId, userId]
  );
  return rows[0] || null;
}

export async function markAllNotificationsRead(userId) {
  await query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
}
