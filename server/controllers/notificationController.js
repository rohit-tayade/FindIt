import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../models/notificationModel.js';

export async function getMyNotifications(req, res, next) {
  try {
    const result = await listUserNotifications(req.currentUser.user_id);
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

export async function readNotification(req, res, next) {
  try {
    const notificationId = Number(req.params.id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({ error: 'Invalid notification ID.' });
    }

    const updated = await markNotificationRead(notificationId, req.currentUser.user_id);
    if (!updated) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return res.json({ notification: updated });
  } catch (error) {
    return next(error);
  }
}

export async function readAllNotifications(req, res, next) {
  try {
    await markAllNotificationsRead(req.currentUser.user_id);
    return res.json({ message: 'All notifications marked as read.' });
  } catch (error) {
    return next(error);
  }
}
