import { Types } from 'mongoose';
import { DateTime } from 'luxon';
import { Category } from '../models/Category.model.js';
import { Task } from '../models/Task.model.js';
import { TimeSession } from '../models/TimeSession.model.js';
import {
  getCurrentMonthBounds,
  getCurrentWeekBounds,
  getDayBoundsUTC,
  getRangeBoundsUTC,
  getTodayDateString,
} from '../utils/timezone.js';

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  totalSeconds: number;
  hours: number;
}

export async function getCategoryBreakdown(
  userId: Types.ObjectId,
  startUTC: Date,
  endUTC: Date
): Promise<CategoryBreakdownItem[]> {
  const categories = await Category.find({ userId }).sort({ createdAt: 1 });
  const agg = await TimeSession.aggregate<{ _id: Types.ObjectId; totalSeconds: number }>([
    {
      $match: {
        userId,
        status: 'completed',
        startTime: { $gte: startUTC, $lte: endUTC },
      },
    },
    { $group: { _id: '$categoryId', totalSeconds: { $sum: '$duration' } } },
  ]);

  const map = new Map(agg.map((item) => [item._id.toString(), item.totalSeconds]));

  return categories.map((cat) => {
    const secs = map.get(cat._id.toString()) ?? 0;
    return {
      categoryId: cat._id.toString(),
      name: cat.name,
      color: cat.color,
      icon: cat.icon,
      totalSeconds: secs,
      hours: Number((secs / 3600).toFixed(2)),
    };
  });
}

export async function getDailySeries(
  userId: Types.ObjectId,
  startDate: string,
  endDate: string,
  timezone: string
) {
  const { start, end } = getRangeBoundsUTC(startDate, endDate, timezone);

  const sessions = await TimeSession.find({
    userId,
    status: 'completed',
    startTime: { $gte: start, $lte: end },
  }).select('startTime duration');

  const tasks = await Task.find({
    userId,
    scheduledDate: { $gte: startDate, $lte: endDate },
  }).select('scheduledDate estimatedDuration');

  const dayMap = new Map<string, { actualSeconds: number; plannedMinutes: number; sessions: number }>();

  let cursor = DateTime.fromISO(startDate, { zone: timezone });
  const last = DateTime.fromISO(endDate, { zone: timezone });
  while (cursor <= last) {
    const iso = cursor.toISODate()!;
    dayMap.set(iso, { actualSeconds: 0, plannedMinutes: 0, sessions: 0 });
    cursor = cursor.plus({ days: 1 });
  }

  for (const s of sessions) {
    const localDay = DateTime.fromJSDate(s.startTime).setZone(timezone).toISODate();
    if (localDay && dayMap.has(localDay)) {
      const entry = dayMap.get(localDay)!;
      entry.actualSeconds += s.duration;
      entry.sessions += 1;
    }
  }

  for (const t of tasks) {
    if (t.scheduledDate && dayMap.has(t.scheduledDate)) {
      dayMap.get(t.scheduledDate)!.plannedMinutes += t.estimatedDuration || 0;
    }
  }

  return Array.from(dayMap.entries()).map(([date, val]) => ({
    date,
    label: DateTime.fromISO(date).toFormat('ccc dd'),
    actualHours: Number((val.actualSeconds / 3600).toFixed(2)),
    plannedHours: Number((val.plannedMinutes / 60).toFixed(2)),
    actualSeconds: val.actualSeconds,
    plannedMinutes: val.plannedMinutes,
    sessions: val.sessions,
  }));
}

export async function getTaskBreakdown(
  userId: Types.ObjectId,
  startUTC: Date,
  endUTC: Date
) {
  return TimeSession.aggregate([
    {
      $match: {
        userId,
        status: 'completed',
        startTime: { $gte: startUTC, $lte: endUTC },
      },
    },
    {
      $group: {
        _id: '$taskId',
        totalSeconds: { $sum: '$duration' },
        sessionCount: { $sum: 1 },
      },
    },
    { $sort: { totalSeconds: -1 } },
    { $limit: 15 },
    {
      $lookup: {
        from: 'tasks',
        localField: '_id',
        foreignField: '_id',
        as: 'task',
      },
    },
    { $unwind: '$task' },
    {
      $lookup: {
        from: 'categories',
        localField: 'task.categoryId',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        taskId: '$_id',
        title: '$task.title',
        status: '$task.status',
        estimatedDuration: '$task.estimatedDuration',
        categoryName: '$category.name',
        categoryColor: '$category.color',
        totalSeconds: 1,
        sessionCount: 1,
      },
    },
  ]);
}

export async function getPeriodBounds(
  period: 'daily' | 'weekly' | 'monthly',
  timezone: string
) {
  if (period === 'daily') {
    const today = getTodayDateString(timezone);
    const { start, end } = getDayBoundsUTC(today, timezone);
    return { startDate: today, endDate: today, startUTC: start, endUTC: end };
  }
  if (period === 'weekly') {
    return getCurrentWeekBounds(timezone);
  }
  return getCurrentMonthBounds(timezone);
}
