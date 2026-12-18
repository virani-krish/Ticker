import { NextFunction, Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Notification } from '../models/Notification.model.js';
import { PushSubscription } from '../models/PushSubscription.model.js';
import {
  getVapidPublicKey,
  isWebPushConfigured,
  sendWebPushToUser,
} from '../services/pushNotification.service.js';
import { AppError } from '../utils/AppError.js';

export const subscribePushSchema = z.object({
  endpoint: z.string().trim().url(),
  keys: z.object({
    p256dh: z.string().trim().min(1),
    auth: z.string().trim().min(1),
  }),
});

export const unsubscribePushSchema = z.object({
  endpoint: z.string().trim().url(),
});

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

export async function getPushConfig(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  res.json({
    success: true,
    enabled: isWebPushConfigured(),
    publicKey: getVapidPublicKey(),
  });
}

export async function subscribePush(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isWebPushConfigured()) {
      return next(new AppError('Web Push is not configured on the server', 503));
    }

    const { endpoint, keys } = req.body as z.infer<typeof subscribePushSchema>;
    const userAgent = (req.headers['user-agent'] || '').slice(0, 300);

    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        $set: {
          userId: req.user!._id,
          endpoint,
          keys,
          userAgent,
        },
      },
      { upsert: true, new: true }
    );

    res.status(201).json({ success: true, message: 'Push subscription saved' });
  } catch (err) {
    next(err);
  }
}

export async function unsubscribePush(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { endpoint } = req.body as z.infer<typeof unsubscribePushSchema>;
    await PushSubscription.deleteOne({ endpoint, userId: req.user!._id });
    res.json({ success: true, message: 'Push subscription removed' });
  } catch (err) {
    next(err);
  }
}

export async function sendTestPush(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isWebPushConfigured()) {
      return next(new AppError('Web Push is not configured on the server', 503));
    }

    const result = await sendWebPushToUser(req.user!._id, {
      title: 'Ticker Push Active',
      body: 'Browser push notifications are working properly.',
      url: '/settings',
      tag: 'ticker-push-test',
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}
