import { NextFunction, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { Category } from '../models/Category.model.js';
import { Task } from '../models/Task.model.js';
import { TimeSession } from '../models/TimeSession.model.js';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/AppError.js';
import { closeSessionAndSyncTask } from '../services/timer.service.js';

export const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(2000).optional().default(''),
  categoryId: z.string().min(1),
  priority: z.enum(['Low', 'Medium', 'High']).optional().default('Medium'),
  status: z
    .enum(['Pending', 'In Progress', 'Paused', 'Completed'])
    .optional()
    .default('Pending'),
  scheduledDate: z.string().nullable().optional(),
  scheduledStartTime: z.string().nullable().optional(),
  scheduledEndTime: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  estimatedDuration: z.number().min(0).max(10000).optional().default(0),
});

export const updateTaskSchema = createTaskSchema.partial();

export async function getTasks(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const filter: Record<string, unknown> = { userId };

    const { search, categoryId, status, priority, date, sortBy, sortOrder } = req.query;

    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { description: regex }];
    }
    if (typeof categoryId === 'string' && categoryId) {
      filter.categoryId = categoryId;
    }
    if (typeof status === 'string' && status) {
      filter.status = status;
    }
    if (typeof priority === 'string' && priority) {
      filter.priority = priority;
    }
    if (typeof date === 'string' && date) {
      filter.scheduledDate = date;
    }

    const allowedSortFields: Record<string, string> = {
      createdAt: 'createdAt',
      updatedAt: 'updatedAt',
      dueDate: 'dueDate',
      scheduledDate: 'scheduledDate',
      priority: 'priority',
      title: 'title',
      actualTimeSpent: 'actualTimeSpent',
    };
    const sortField =
      typeof sortBy === 'string' && allowedSortFields[sortBy]
        ? allowedSortFields[sortBy]
        : 'createdAt';
    const order = sortOrder === 'asc' ? 1 : -1;

    const tasks = await Task.find(filter)
      .populate('categoryId', 'name color icon status')
      .sort({ [sortField]: order });

    // Attach session count & last session date efficiently
    const taskIds = tasks.map((t) => t._id);
    const sessionStats = await TimeSession.aggregate<{
      _id: Types.ObjectId;
      sessionCount: number;
      lastSessionDate: Date;
    }>([
      { $match: { userId, taskId: { $in: taskIds } } },
      {
        $group: {
          _id: '$taskId',
          sessionCount: { $sum: 1 },
          lastSessionDate: { $max: '$startTime' },
        },
      },
    ]);

    const statsMap = new Map(sessionStats.map((s) => [s._id.toString(), s]));
    const enriched = tasks.map((t) => {
      const stat = statsMap.get(t._id.toString());
      return {
        ...t.toObject(),
        sessionCount: stat?.sessionCount ?? 0,
        lastSessionDate: stat?.lastSessionDate ?? null,
      };
    });

    res.json({ success: true, tasks: enriched });
  } catch (err) {
    next(err);
  }
}

export async function createTask(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = req.body as z.infer<typeof createTaskSchema>;
    const category = await Category.findOne({
      _id: data.categoryId,
      userId: req.user!._id,
    });
    if (!category) {
      return next(new AppError('Selected category does not exist', 400));
    }

    const task = await Task.create({
      ...data,
      userId: req.user!._id,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      completedAt: data.status === 'Completed' ? new Date() : null,
    });

    const populated = await Task.findById(task._id).populate(
      'categoryId',
      'name color icon status'
    );
    res.status(201).json({
      success: true,
      task: { ...populated!.toObject(), sessionCount: 0, lastSessionDate: null },
    });
  } catch (err) {
    next(err);
  }
}

export async function getTaskById(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      userId: req.user!._id,
    }).populate('categoryId', 'name color icon status');

    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const sessions = await TimeSession.find({
      userId: req.user!._id,
      taskId: task._id,
    }).sort({ startTime: -1 });

    res.json({
      success: true,
      task: {
        ...task.toObject(),
        sessionCount: sessions.length,
        lastSessionDate: sessions[0]?.startTime ?? null,
      },
      sessions,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTask(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updates = req.body as z.infer<typeof updateTaskSchema>;
    const task = await Task.findOne({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    if (updates.categoryId) {
      const category = await Category.findOne({
        _id: updates.categoryId,
        userId: req.user!._id,
      });
      if (!category) {
        return next(new AppError('Selected category does not exist', 400));
      }
      // Keep categoryId synced on existing sessions for analytics consistency
      if (updates.categoryId !== task.categoryId.toString()) {
        await TimeSession.updateMany(
          { taskId: task._id, userId: req.user!._id },
          { $set: { categoryId: category._id } }
        );
      }
    }

    // If task is marked Completed while its timer is active, close the active session cleanly
    if (updates.status === 'Completed' && task.status !== 'Completed') {
      const activeSession = await TimeSession.findOne({
        userId: req.user!._id,
        taskId: task._id,
        status: 'active',
      });
      if (activeSession) {
        await closeSessionAndSyncTask(activeSession, 'Completed');
      }
      task.completedAt = new Date();
    } else if (updates.status && updates.status !== 'Completed') {
      task.completedAt = null;
    }

    Object.assign(task, {
      ...updates,
      dueDate:
        updates.dueDate !== undefined
          ? updates.dueDate
            ? new Date(updates.dueDate)
            : null
          : task.dueDate,
    });

    await task.save();

    const populated = await Task.findById(task._id).populate(
      'categoryId',
      'name color icon status'
    );
    const sessionCount = await TimeSession.countDocuments({ taskId: task._id });
    const latestSession = await TimeSession.findOne({ taskId: task._id }).sort({
      startTime: -1,
    });

    res.json({
      success: true,
      task: {
        ...populated!.toObject(),
        sessionCount,
        lastSessionDate: latestSession?.startTime ?? null,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTask(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    await TimeSession.deleteMany({ taskId: task._id, userId: req.user!._id });
    await task.deleteOne();

    res.json({ success: true, message: 'Task and its time sessions deleted' });
  } catch (err) {
    next(err);
  }
}
