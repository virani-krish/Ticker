import { NextFunction, Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Category } from '../models/Category.model.js';
import { Goal } from '../models/Goal.model.js';
import { Task } from '../models/Task.model.js';
import { evaluateGoalsForUser } from '../services/goalEvaluator.service.js';
import { AppError } from '../utils/AppError.js';

export const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional().default(''),
  goalType: z.enum(['Daily', 'Weekly']),
  trackingMode: z.enum(['todo', 'task']).optional().default('todo'),
  categoryId: z.string().nullable().optional(),
  relatedTaskId: z.string().nullable().optional(),
  targetDuration: z.number().min(0).max(10080).optional().default(0),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const updateGoalSchema = createGoalSchema.partial().extend({
  status: z.enum(['Active', 'Achieved', 'Missed']).optional(),
});

export async function getGoals(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const timezone = req.user!.timezone || 'Asia/Kolkata';
    const goals = await evaluateGoalsForUser(req.user!._id, timezone);

    const achieved = goals.filter((g) => g.status === 'Achieved').length;
    const missed = goals.filter((g) => g.status === 'Missed').length;
    const active = goals.filter((g) => g.status === 'Active').length;
    const total = goals.length;
    const achievementRate = total > 0 ? Math.round((achieved / total) * 100) : 0;

    res.json({
      success: true,
      goals,
      stats: { total, achieved, active, missed, achievementRate },
    });
  } catch (err) {
    next(err);
  }
}

export async function createGoal(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = req.body as z.infer<typeof createGoalSchema>;
    if (data.endDate < data.startDate) {
      return next(new AppError('End date cannot be earlier than start date', 400));
    }

    if (data.categoryId) {
      const cat = await Category.findOne({ _id: data.categoryId, userId: req.user!._id });
      if (!cat) return next(new AppError('Category not found', 400));
    }

    if (data.trackingMode === 'task' && data.relatedTaskId) {
      const task = await Task.findOne({ _id: data.relatedTaskId, userId: req.user!._id });
      if (!task) return next(new AppError('Related task not found', 400));
    }

    const goal = await Goal.create({
      ...data,
      categoryId: data.categoryId || null,
      relatedTaskId: data.trackingMode === 'task' ? data.relatedTaskId || null : null,
      targetDuration: 0,
      userId: req.user!._id,
    });

    const populated = await Goal.findById(goal._id)
      .populate('categoryId', 'name color icon')
      .populate('relatedTaskId', 'title status');

    const [enriched] = await evaluateGoalsForUser(
      req.user!._id,
      req.user!.timezone || 'Asia/Kolkata',
      [populated!]
    );

    res.status(201).json({ success: true, goal: enriched });
  } catch (err) {
    next(err);
  }
}

export async function updateGoal(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, userId: req.user!._id });
    if (!goal) return next(new AppError('Goal not found', 404));

    const updates = req.body as z.infer<typeof updateGoalSchema>;
    if (updates.trackingMode === 'task' && updates.relatedTaskId) {
      const task = await Task.findOne({ _id: updates.relatedTaskId, userId: req.user!._id });
      if (!task) return next(new AppError('Related task not found', 400));
    }

    const nextMode = updates.trackingMode ?? goal.trackingMode;
    Object.assign(goal, {
      ...updates,
      categoryId:
        updates.categoryId !== undefined ? updates.categoryId || null : goal.categoryId,
      relatedTaskId:
        nextMode === 'task'
          ? updates.relatedTaskId !== undefined
            ? updates.relatedTaskId || null
            : goal.relatedTaskId
          : null,
    });

    if (goal.endDate < goal.startDate) {
      return next(new AppError('End date cannot be earlier than start date', 400));
    }

    await goal.save();

    const populated = await Goal.findById(goal._id)
      .populate('categoryId', 'name color icon')
      .populate('relatedTaskId', 'title status');

    const [enriched] = await evaluateGoalsForUser(
      req.user!._id,
      req.user!.timezone || 'Asia/Kolkata',
      [populated!]
    );

    res.json({ success: true, goal: enriched });
  } catch (err) {
    next(err);
  }
}

export async function deleteGoal(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, userId: req.user!._id });
    if (!goal) return next(new AppError('Goal not found', 404));
    res.json({ success: true, message: 'Goal deleted' });
  } catch (err) {
    next(err);
  }
}
