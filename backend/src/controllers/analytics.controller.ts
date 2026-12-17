import { NextFunction, Response } from 'express';
import { DateTime } from 'luxon';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Task } from '../models/Task.model.js';
import { TimeSession } from '../models/TimeSession.model.js';
import {
  getCategoryBreakdown,
  getDailySeries,
  getPeriodBounds,
  getTaskBreakdown,
} from '../services/analytics.service.js';
import { evaluateGoalsForUser } from '../services/goalEvaluator.service.js';
import { getRangeBoundsUTC, getTodayDateString } from '../utils/timezone.js';

async function buildReportForRange(
  req: AuthRequest,
  startDate: string,
  endDate: string,
  startUTC: Date,
  endUTC: Date
) {
  const userId = req.user!._id;
  const timezone = req.user!.timezone || 'Asia/Kolkata';

  const [categories, topTasks, dailySeries, completedTasks, allGoals, totalAgg] =
    await Promise.all([
      getCategoryBreakdown(userId, startUTC, endUTC),
      getTaskBreakdown(userId, startUTC, endUTC),
      getDailySeries(userId, startDate, endDate, timezone),
      Task.find({
        userId,
        status: 'Completed',
        completedAt: { $gte: startUTC, $lte: endUTC },
      })
        .populate('categoryId', 'name color icon')
        .sort({ completedAt: -1 }),
      evaluateGoalsForUser(userId, timezone),
      TimeSession.aggregate<{ totalSeconds: number; totalSessions: number }>([
        {
          $match: {
            userId,
            status: 'completed',
            startTime: { $gte: startUTC, $lte: endUTC },
          },
        },
        {
          $group: {
            _id: null,
            totalSeconds: { $sum: '$duration' },
            totalSessions: { $sum: 1 },
          },
        },
      ]),
    ]);

  const totalSeconds = totalAgg[0]?.totalSeconds ?? 0;
  const totalSessions = totalAgg[0]?.totalSessions ?? 0;

  const daysCount = Math.max(
    1,
    Math.round(
      DateTime.fromISO(endDate).diff(DateTime.fromISO(startDate), 'days').days + 1
    )
  );
  const dailyAverageHours = Number((totalSeconds / 3600 / daysCount).toFixed(2));

  const goalsInRange = allGoals.filter(
    (g) => g.startDate <= endDate && g.endDate >= startDate
  );
  const achievedGoalsCount = goalsInRange.filter(
    (g) => g.status === 'Achieved' || g.progress.achieved
  ).length;
  const goalCompletionRate =
    goalsInRange.length > 0
      ? Math.round((achievedGoalsCount / goalsInRange.length) * 100)
      : 0;

  return {
    startDate,
    endDate,
    totalSeconds,
    totalHours: Number((totalSeconds / 3600).toFixed(2)),
    totalSessions,
    dailyAverageHours,
    completedTasksCount: completedTasks.length,
    completedTasks,
    categories,
    topCategories: [...categories].sort((a, b) => b.totalSeconds - a.totalSeconds),
    topTasks,
    dailySeries,
    goals: goalsInRange,
    goalCompletionRate,
  };
}

export async function getDailyReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const bounds = await getPeriodBounds('daily', timezone);
    const report = await buildReportForRange(
      req,
      bounds.startDate,
      bounds.endDate,
      bounds.startUTC,
      bounds.endUTC
    );
    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

export async function getWeeklyReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const bounds = await getPeriodBounds('weekly', timezone);
    const report = await buildReportForRange(
      req,
      bounds.startDate,
      bounds.endDate,
      bounds.startUTC,
      bounds.endUTC
    );
    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

export async function getMonthlyReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const bounds = await getPeriodBounds('monthly', timezone);
    const report = await buildReportForRange(
      req,
      bounds.startDate,
      bounds.endDate,
      bounds.startUTC,
      bounds.endUTC
    );
    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

export async function getCustomReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const today = getTodayDateString(timezone);
    const startDate =
      typeof req.query.startDate === 'string' && req.query.startDate
        ? req.query.startDate
        : DateTime.fromISO(today).minus({ days: 6 }).toISODate()!;
    const endDate =
      typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : today;

    const { start, end } = getRangeBoundsUTC(startDate, endDate, timezone);
    const report = await buildReportForRange(req, startDate, endDate, start, end);
    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}
