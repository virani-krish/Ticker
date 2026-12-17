import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Reminder } from '../models/Reminder.model.js';
import { Task } from '../models/Task.model.js';
import { TimeSession } from '../models/TimeSession.model.js';
import {
  getCategoryBreakdown,
  getDailySeries,
  getTaskBreakdown,
} from '../services/analytics.service.js';
import { evaluateGoalsForUser } from '../services/goalEvaluator.service.js';
import { getActiveSessionForUser } from '../services/timer.service.js';
import {
  getCurrentWeekBounds,
  getDayBoundsUTC,
  getTodayDateString,
} from '../utils/timezone.js';

export async function getDashboardSummary(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const todayStr = getTodayDateString(timezone);
    const { start: todayStart, end: todayEnd } = getDayBoundsUTC(todayStr, timezone);
    const week = getCurrentWeekBounds(timezone);

    const [
      todaySessionsAgg,
      weekSessionsAgg,
      completedTasksCount,
      pendingTasksCount,
      todayTasks,
      upcomingReminders,
      activeSession,
      goals,
      todayCategories,
      weekCategories,
      weeklySeries,
    ] = await Promise.all([
      TimeSession.aggregate<{ totalSeconds: number; count: number }>([
        {
          $match: {
            userId,
            status: 'completed',
            startTime: { $gte: todayStart, $lte: todayEnd },
          },
        },
        {
          $group: {
            _id: null,
            totalSeconds: { $sum: '$duration' },
            count: { $sum: 1 },
          },
        },
      ]),
      TimeSession.aggregate<{ totalSeconds: number; count: number }>([
        {
          $match: {
            userId,
            status: 'completed',
            startTime: { $gte: week.startUTC, $lte: week.endUTC },
          },
        },
        {
          $group: {
            _id: null,
            totalSeconds: { $sum: '$duration' },
            count: { $sum: 1 },
          },
        },
      ]),
      Task.countDocuments({ userId, status: 'Completed' }),
      Task.countDocuments({ userId, status: { $ne: 'Completed' } }),
      Task.find({
        userId,
        $or: [{ scheduledDate: todayStr }, { status: 'In Progress' }],
      })
        .populate('categoryId', 'name color icon')
        .sort({ priority: -1, createdAt: -1 })
        .limit(8),
      Reminder.find({ userId, status: 'Pending' })
        .populate('relatedTaskId', 'title')
        .sort({ remindAt: 1 })
        .limit(5),
      getActiveSessionForUser(userId),
      evaluateGoalsForUser(userId, timezone),
      getCategoryBreakdown(userId, todayStart, todayEnd),
      getCategoryBreakdown(userId, week.startUTC, week.endUTC),
      getDailySeries(userId, week.startDate, week.endDate, timezone),
    ]);

    const todayGoals = goals.filter((g) => g.goalType === 'Daily' && g.startDate <= todayStr && g.endDate >= todayStr);
    const weeklyGoals = goals.filter((g) => g.goalType === 'Weekly' && g.startDate <= todayStr && g.endDate >= todayStr);

    const avgGoalPct = (list: typeof goals) =>
      list.length === 0
        ? 0
        : Math.round(
            list.reduce((sum, g) => sum + g.progress.completionPercentage, 0) / list.length
          );

    res.json({
      success: true,
      today: {
        date: todayStr,
        totalSeconds: todaySessionsAgg[0]?.totalSeconds ?? 0,
        totalActivities: todaySessionsAgg[0]?.count ?? 0,
        completedTasks: completedTasksCount,
        pendingTasks: pendingTasksCount,
        goalProgressPercentage: avgGoalPct(todayGoals),
        categories: todayCategories,
        tasks: todayTasks,
      },
      weekly: {
        startDate: week.startDate,
        endDate: week.endDate,
        totalSeconds: weekSessionsAgg[0]?.totalSeconds ?? 0,
        goalProgressPercentage: avgGoalPct(weeklyGoals),
        categories: weekCategories,
        dailySeries: weeklySeries,
        completedVsPending: {
          completed: completedTasksCount,
          pending: pendingTasksCount,
        },
      },
      activeSession,
      upcomingReminders,
      activeGoals: [...todayGoals, ...weeklyGoals].slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
}

export async function getDashboardDaily(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const todayStr = getTodayDateString(timezone);
    const { start, end } = getDayBoundsUTC(todayStr, timezone);

    const [categories, topTasks] = await Promise.all([
      getCategoryBreakdown(req.user!._id, start, end),
      getTaskBreakdown(req.user!._id, start, end),
    ]);

    res.json({ success: true, date: todayStr, categories, topTasks });
  } catch (err) {
    next(err);
  }
}

export async function getDashboardWeekly(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const week = getCurrentWeekBounds(timezone);

    const [dailySeries, categories] = await Promise.all([
      getDailySeries(req.user!._id, week.startDate, week.endDate, timezone),
      getCategoryBreakdown(req.user!._id, week.startUTC, week.endUTC),
    ]);

    res.json({
      success: true,
      startDate: week.startDate,
      endDate: week.endDate,
      dailySeries,
      categories,
    });
  } catch (err) {
    next(err);
  }
}

export async function getDashboardCategoryStats(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const range = req.query.range === 'weekly' ? 'weekly' : 'daily';

    if (range === 'weekly') {
      const week = getCurrentWeekBounds(timezone);
      const categories = await getCategoryBreakdown(req.user!._id, week.startUTC, week.endUTC);
      res.json({ success: true, range, categories });
      return;
    }

    const todayStr = getTodayDateString(timezone);
    const { start, end } = getDayBoundsUTC(todayStr, timezone);
    const categories = await getCategoryBreakdown(req.user!._id, start, end);
    res.json({ success: true, range, categories });
  } catch (err) {
    next(err);
  }
}
