import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Notification } from '../models/Notification.model.js';
import { AppError } from '../utils/AppError.js';

export async function getNotifications(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const notifications = await Notification.find({ userId: req.user!._id })
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!._id },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!notif) return next(new AppError('Notification not found', 404));
    res.json({ success: true, notification: notif });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await Notification.updateMany(
      { userId: req.user!._id, isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
}
