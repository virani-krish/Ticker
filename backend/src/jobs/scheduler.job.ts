import cron from 'node-cron';
import { DateTime } from 'luxon';
import { Notification } from '../models/Notification.model.js';
import { Reminder } from '../models/Reminder.model.js';
import { User } from '../models/User.model.js';
import { evaluateGoalsForUser } from '../services/goalEvaluator.service.js';
import { sendWebPushToUser } from '../services/pushNotification.service.js';
import { parseLocalDateTimeToUTC } from '../utils/timezone.js';

export async function processDueRemindersAndGoals(): Promise<void> {
  const now = new Date();

  const dueReminders = await Reminder.find({
    status: 'Pending',
    notificationSent: false,
    remindAt: { $lte: now },
  });

  for (const reminder of dueReminders) {
    const createdNotification = await Notification.create({
      userId: reminder.userId,
      title: `Reminder: ${reminder.title}`,
      message:
        reminder.description ||
        `Scheduled for ${reminder.date} at ${reminder.time}`,
      type: 'reminder',
      relatedTaskId: reminder.relatedTaskId || null,
      relatedReminderId: reminder._id,
    });

    await sendWebPushToUser(reminder.userId, {
      title: createdNotification.title,
      body: createdNotification.message,
      url: '/reminders',
      tag: createdNotification._id.toString(),
      notificationId: createdNotification._id.toString(),
    });

    reminder.lastTriggeredAt = now;

    if (reminder.recurrence === 'None') {
      reminder.notificationSent = true;
    } else {
      const user = await User.findById(reminder.userId).select('timezone');
      const tz = user?.timezone || 'Asia/Kolkata';
      let nextLocal = DateTime.fromISO(`${reminder.date}T${reminder.time}`, { zone: tz });

      if (reminder.recurrence === 'Daily') nextLocal = nextLocal.plus({ days: 1 });
      else if (reminder.recurrence === 'Weekly') nextLocal = nextLocal.plus({ weeks: 1 });
      else if (reminder.recurrence === 'Monthly') nextLocal = nextLocal.plus({ months: 1 });

      reminder.date = nextLocal.toISODate()!;
      reminder.time = nextLocal.toFormat('HH:mm');
      reminder.remindAt = parseLocalDateTimeToUTC(reminder.date, reminder.time, tz);
      reminder.notificationSent = false;
    }

    await reminder.save();
  }

  // Evaluate active goals periodically
  const users = await User.find().select('_id timezone');
  for (const u of users) {
    await evaluateGoalsForUser(u._id, u.timezone || 'Asia/Kolkata');
  }
}

export function startBackgroundJobs(): void {
  cron.schedule('* * * * *', () => {
    processDueRemindersAndGoals().catch((err) => {
      console.error('[Scheduler Error]', err);
    });
  });
  console.log('[Scheduler] node-cron reminder & goal evaluator started (every 1 min)');
}
