import { NextFunction, Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Reminder } from '../models/Reminder.model.js';
import { Task } from '../models/Task.model.js';
import { AppError } from '../utils/AppError.js';
import { parseLocalDateTimeToUTC } from '../utils/timezone.js';

export const createReminderSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional().default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  recurrence: z.enum(['None', 'Daily', 'Weekly', 'Monthly']).optional().default('None'),
  relatedTaskId: z.string().nullable().optional(),
  status: z.enum(['Pending', 'Completed']).optional().default('Pending'),
});

export const updateReminderSchema = createReminderSchema.partial();

export async function getReminders(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filter: Record<string, unknown> = { userId: req.user!._id };
    if (req.query.status === 'Pending' || req.query.status === 'Completed') {
      filter.status = req.query.status;
    }

    const reminders = await Reminder.find(filter)
      .populate('relatedTaskId', 'title status')
      .sort({ status: 1, remindAt: 1 });

    res.json({ success: true, reminders });
  } catch (err) {
    next(err);
  }
}

export async function createReminder(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = req.body as z.infer<typeof createReminderSchema>;
    const timezone = req.user!.timezone || 'Asia/Kolkata';

    if (data.relatedTaskId) {
      const task = await Task.findOne({ _id: data.relatedTaskId, userId: req.user!._id });
      if (!task) return next(new AppError('Related task not found', 400));
    }

    const remindAt = parseLocalDateTimeToUTC(data.date, data.time, timezone);

    const reminder = await Reminder.create({
      ...data,
      relatedTaskId: data.relatedTaskId || null,
      remindAt,
      userId: req.user!._id,
      notificationSent: false,
    });

    const populated = await Reminder.findById(reminder._id).populate(
      'relatedTaskId',
      'title status'
    );
    res.status(201).json({ success: true, reminder: populated });
  } catch (err) {
    next(err);
  }
}

export async function updateReminder(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reminder = await Reminder.findOne({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!reminder) return next(new AppError('Reminder not found', 404));

    const updates = req.body as z.infer<typeof updateReminderSchema>;
    const timezone = req.user!.timezone || 'Asia/Kolkata';

    const nextDate = updates.date ?? reminder.date;
    const nextTime = updates.time ?? reminder.time;
    const scheduleChanged = updates.date !== undefined || updates.time !== undefined;

    Object.assign(reminder, {
      ...updates,
      relatedTaskId:
        updates.relatedTaskId !== undefined
          ? updates.relatedTaskId || null
          : reminder.relatedTaskId,
    });

    if (scheduleChanged) {
      reminder.remindAt = parseLocalDateTimeToUTC(nextDate, nextTime, timezone);
      reminder.notificationSent = false;
    }

    await reminder.save();

    const populated = await Reminder.findById(reminder._id).populate(
      'relatedTaskId',
      'title status'
    );
    res.json({ success: true, reminder: populated });
  } catch (err) {
    next(err);
  }
}

export async function deleteReminder(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reminder = await Reminder.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!reminder) return next(new AppError('Reminder not found', 404));
    res.json({ success: true, message: 'Reminder deleted' });
  } catch (err) {
    next(err);
  }
}
