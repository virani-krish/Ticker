import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Reminder } from '../models/Reminder.model.js';
import { Task } from '../models/Task.model.js';

export async function getCalendarEvents(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const { start, end } = req.query;

    const taskFilter: Record<string, unknown> = {
      userId,
      scheduledDate: { $ne: null },
    };
    if (typeof start === 'string' && typeof end === 'string') {
      taskFilter.scheduledDate = { $gte: start.slice(0, 10), $lte: end.slice(0, 10) };
    }

    const reminderFilter: Record<string, unknown> = {
      userId,
      status: 'Pending',
    };
    if (typeof start === 'string' && typeof end === 'string') {
      reminderFilter.date = { $gte: start.slice(0, 10), $lte: end.slice(0, 10) };
    }

    const [tasks, reminders] = await Promise.all([
      Task.find(taskFilter).populate('categoryId', 'name color icon'),
      Reminder.find(reminderFilter),
    ]);

    const taskEvents = tasks.map((t) => {
      const cat = t.categoryId as unknown as {
        _id: string;
        name: string;
        color: string;
      } | null;

      const hasTimes = Boolean(t.scheduledStartTime && t.scheduledEndTime);
      const startIso = hasTimes
        ? `${t.scheduledDate}T${t.scheduledStartTime}`
        : t.scheduledDate!;
      const endIso = hasTimes
        ? `${t.scheduledDate}T${t.scheduledEndTime}`
        : undefined;

      return {
        id: `task-${t._id}`,
        title: t.title,
        start: startIso,
        end: endIso,
        allDay: !hasTimes,
        backgroundColor: cat?.color || '#6366f1',
        borderColor: cat?.color || '#6366f1',
        extendedProps: {
          kind: 'task',
          taskId: t._id,
          status: t.status,
          priority: t.priority,
          categoryName: cat?.name || 'Uncategorized',
          estimatedDuration: t.estimatedDuration,
          actualTimeSpent: t.actualTimeSpent,
        },
      };
    });

    const reminderEvents = reminders.map((r) => ({
      id: `reminder-${r._id}`,
      title: `🔔 ${r.title}`,
      start: `${r.date}T${r.time}`,
      allDay: false,
      editable: false,
      backgroundColor: '#f59e0b',
      borderColor: '#d97706',
      extendedProps: {
        kind: 'reminder',
        reminderId: r._id,
        description: r.description,
        recurrence: r.recurrence,
      },
    }));

    res.json({
      success: true,
      events: [...taskEvents, ...reminderEvents],
    });
  } catch (err) {
    next(err);
  }
}
