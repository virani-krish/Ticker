import { Types } from 'mongoose';
import { sendNotification, setVapidDetails } from 'web-push';
import { env } from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.model.js';
import { User } from '../models/User.model.js';

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  notificationId?: string;
}

let vapidInitialized = false;
let vapidValid = false;

function ensureVapidConfigured(): boolean {
  if (vapidInitialized) return vapidValid;
  vapidInitialized = true;

  if (!env.vapidPublicKey || !env.vapidPrivateKey) {
    vapidValid = false;
    return false;
  }

  try {
    setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
    vapidValid = true;
  } catch (err) {
    console.error('[WebPush] Invalid VAPID configuration:', err instanceof Error ? err.message : err);
    vapidValid = false;
  }
  return vapidValid;
}

export function isWebPushConfigured(): boolean {
  return ensureVapidConfigured();
}

export function getVapidPublicKey(): string | null {
  return ensureVapidConfigured() ? env.vapidPublicKey : null;
}

/**
 * Send a Web Push notification to all active browser subscriptions for a user.
 * Automatically removes stale/expired subscriptions (HTTP 404/410).
 */
export async function sendWebPushToUser(
  userId: Types.ObjectId | string,
  payload: WebPushPayload
): Promise<{ sent: number; failed: number }> {
  if (!ensureVapidConfigured()) {
    return { sent: 0, failed: 0 };
  }

  const user = await User.findById(userId).select('pushNotificationsEnabled');
  if (!user || !user.pushNotificationsEnabled) {
    return { sent: 0, failed: 0 };
  }

  const subscriptions = await PushSubscription.find({ userId });
  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const serializedPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/reminders',
    tag: payload.tag || payload.notificationId || 'ticker-alert',
    notificationId: payload.notificationId,
  });

  let sent = 0;
  let failed = 0;
  const expiredIds: Types.ObjectId[] = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.keys.p256dh,
              auth: sub.keys.auth,
            },
          },
          serializedPayload
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub._id as Types.ObjectId);
        } else {
          console.error(
            '[WebPush] Failed to deliver notification:',
            err instanceof Error ? err.message : err
          );
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await PushSubscription.deleteMany({ _id: { $in: expiredIds } });
  }

  return { sent, failed };
}
