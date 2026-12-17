import { NextFunction, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Task } from '../models/Task.model.js';
import { TimeSession } from '../models/TimeSession.model.js';
import {
  getActiveSessionForUser,
  pauseOrStopTaskTimer,
  recalculateTaskActualTime,
  startTaskTimer,
} from '../services/timer.service.js';
import { AppError } from '../utils/AppError.js';
import {
  formatUTCDateInZone,
  getRangeBoundsUTC,
  parseLocalDateTimeToUTC,
} from '../utils/timezone.js';

export const startTimerSchema = z.object({
  forceSwitch: z.boolean().optional().default(false),
});

export const stopTimerSchema = z.object({
  completeTask: z.boolean().optional().default(false),
});

const TIME_STRING_REGEX = /^\d{2}:\d{2}(:\d{2})?$/;

export const manualTimeSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    startTime: z.string().regex(TIME_STRING_REGEX).optional().or(z.literal('')),
    endTime: z.string().regex(TIME_STRING_REGEX).optional().or(z.literal('')),
    durationMinutes: z.number().positive().max(1440).optional(),
    notes: z.string().trim().max(1000).optional().default(''),
  })
  .refine(
    (d) => (Boolean(d.startTime) && Boolean(d.endTime)) || (d.durationMinutes ?? 0) > 0,
    { message: 'Provide either Start & End time, or a Duration in minutes' }
  );

export const updateManualSessionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(TIME_STRING_REGEX).optional().or(z.literal('')),
  endTime: z.string().regex(TIME_STRING_REGEX).optional().or(z.literal('')),
  durationMinutes: z.number().positive().max(1440).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function getActiveSession(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const session = await getActiveSessionForUser(req.user!._id);
    res.json({ success: true, session });
  } catch (err) {
    next(err);
  }
}

export async function startTaskTimerHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { forceSwitch } = req.body as z.infer<typeof startTimerSchema>;
    const result = await startTaskTimer(req.user!._id, req.params.id, forceSwitch);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function pauseTaskTimerHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await pauseOrStopTaskTimer(req.user!._id, req.params.id, false);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function resumeTaskTimerHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { forceSwitch } = (req.body || {}) as { forceSwitch?: boolean };
    const result = await startTaskTimer(req.user!._id, req.params.id, Boolean(forceSwitch));
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function stopTaskTimerHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { completeTask } = (req.body || {}) as z.infer<typeof stopTimerSchema>;
    const result = await pauseOrStopTaskTimer(req.user!._id, req.params.id, Boolean(completeTask));
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function getTaskSessions(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await Task.findOne({ _id: req.params.id, userId: req.user!._id });
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const sessions = await TimeSession.find({
      userId: req.user!._id,
      taskId: task._id,
    }).sort({ startTime: -1 });

    res.json({ success: true, sessions });
  } catch (err) {
    next(err);
  }
}

function resolveManualTimes(
  date: string,
  startTimeStr: string | undefined,
  endTimeStr: string | undefined,
  durationMinutes: number | undefined,
  timezone: string
): { start: Date; end: Date; durationSeconds: number } {
  const effectiveStartStr =
    startTimeStr && startTimeStr.trim().length >= 5 ? startTimeStr.trim() : '09:00';
  const start = parseLocalDateTimeToUTC(date, effectiveStartStr, timezone);

  if (startTimeStr && endTimeStr) {
    const end = parseLocalDateTimeToUTC(date, endTimeStr, timezone);
    const diffSeconds = Math.floor((end.getTime() - start.getTime()) / 1000);
    if (diffSeconds <= 0) {
      throw new AppError('End time must be after start time', 400);
    }
    return { start, end, durationSeconds: diffSeconds };
  }

  const mins = durationMinutes ?? 0;
  if (mins <= 0) {
    throw new AppError('Duration must be greater than 0 minutes', 400);
  }
  const durationSeconds = Math.round(mins * 60);
  const end = new Date(start.getTime() + durationSeconds * 1000);
  return { start, end, durationSeconds };
}

export async function addManualTimeHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await Task.findOne({ _id: req.params.id, userId: req.user!._id });
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const body = req.body as z.infer<typeof manualTimeSchema>;
    const { start, end, durationSeconds } = resolveManualTimes(
      body.date,
      body.startTime,
      body.endTime,
      body.durationMinutes,
      req.user!.timezone || 'Asia/Kolkata'
    );

    const session = await TimeSession.create({
      userId: req.user!._id,
      taskId: task._id,
      categoryId: task.categoryId,
      startTime: start,
      endTime: end,
      duration: durationSeconds,
      sessionType: 'manual',
      status: 'completed',
      notes: body.notes || '',
    });

    const totalSeconds = await recalculateTaskActualTime(task._id);

    res.status(201).json({
      success: true,
      session,
      actualTimeSpent: totalSeconds,
    });
  } catch (err) {
    next(err);
  }
}

export async function getActivityHistory(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const filter: Record<string, unknown> = { userId, status: 'completed' };

    const { startDate, endDate, categoryId, taskId, sessionType } = req.query;

    if (typeof categoryId === 'string' && categoryId) {
      filter.categoryId = new Types.ObjectId(categoryId);
    }
    if (typeof taskId === 'string' && taskId) {
      filter.taskId = new Types.ObjectId(taskId);
    }
    if (sessionType === 'automatic' || sessionType === 'manual') {
      filter.sessionType = sessionType;
    }
    if (typeof startDate === 'string' && startDate) {
      const endStr = typeof endDate === 'string' && endDate ? endDate : startDate;
      const bounds = getRangeBoundsUTC(startDate, endStr, timezone);
      filter.startTime = { $gte: bounds.start, $lte: bounds.end };
    } else if (typeof endDate === 'string' && endDate) {
      const bounds = getRangeBoundsUTC('2000-01-01', endDate, timezone);
      filter.startTime = { $lte: bounds.end };
    }

    const sessions = await TimeSession.find(filter)
      .populate('taskId', 'title status priority')
      .populate('categoryId', 'name color icon')
      .sort({ startTime: -1 })
      .limit(500);

    res.json({ success: true, sessions });
  } catch (err) {
    next(err);
  }
}

export async function updateManualSession(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const session = await TimeSession.findOne({
      _id: req.params.sessionId,
      userId: req.user!._id,
    });
    if (!session) {
      return next(new AppError('Time session not found', 404));
    }
    if (session.sessionType !== 'manual') {
      return next(new AppError('Only manual time entries can be edited', 400));
    }

    const body = req.body as z.infer<typeof updateManualSessionSchema>;
    const timezone = req.user!.timezone || 'Asia/Kolkata';

    if (body.date || body.startTime || body.endTime || body.durationMinutes !== undefined) {
      const existingDate =
        body.date || formatUTCDateInZone(session.startTime, timezone);
      const { start, end, durationSeconds } = resolveManualTimes(
        existingDate,
        body.startTime,
        body.endTime,
        body.durationMinutes,
        timezone
      );
      session.startTime = start;
      session.endTime = end;
      session.duration = durationSeconds;
    }

    if (body.notes !== undefined) {
      session.notes = body.notes;
    }

    await session.save();
    await recalculateTaskActualTime(session.taskId);

    const populated = await TimeSession.findById(session._id)
      .populate('taskId', 'title status priority')
      .populate('categoryId', 'name color icon');

    res.json({ success: true, session: populated });
  } catch (err) {
    next(err);
  }
}

export async function deleteManualSession(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const session = await TimeSession.findOne({
      _id: req.params.sessionId,
      userId: req.user!._id,
    });
    if (!session) {
      return next(new AppError('Time session not found', 404));
    }
    if (session.sessionType !== 'manual') {
      return next(new AppError('Only manual time entries can be deleted', 400));
    }

    const taskId = session.taskId;
    await session.deleteOne();
    await recalculateTaskActualTime(taskId);

    res.json({ success: true, message: 'Manual time entry deleted' });
  } catch (err) {
    next(err);
  }
}
