import { Types } from 'mongoose';
import { Goal, IGoal } from '../models/Goal.model.js';
import { Task } from '../models/Task.model.js';
import { getTodayDateString } from '../utils/timezone.js';

export interface EnrichedGoal {
  _id: Types.ObjectId;
  title: string;
  description: string;
  goalType: 'Daily' | 'Weekly';
  trackingMode: 'todo' | 'task';
  categoryId: unknown;
  relatedTaskId: unknown;
  targetDuration: number;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Achieved' | 'Missed';
  createdAt: Date;
  updatedAt: Date;
  progress: {
    targetSeconds: number;
    actualSeconds: number;
    remainingSeconds: number;
    completionPercentage: number;
    achieved: boolean;
  };
}

export async function evaluateGoalsForUser(
  userId: Types.ObjectId,
  timezone: string,
  goalsList?: IGoal[]
): Promise<EnrichedGoal[]> {
  const goals =
    goalsList ??
    (await Goal.find({ userId })
      .populate('categoryId', 'name color icon')
      .populate('relatedTaskId', 'title status')
      .sort({ startDate: -1, createdAt: -1 }));

  const todayStr = getTodayDateString(timezone);
  const enriched: EnrichedGoal[] = [];

  for (const goal of goals) {
    let targetSeconds = 1;
    let actualSeconds = 0;
    let achieved = false;

    if (goal.trackingMode === 'task' && goal.relatedTaskId) {
      const linkedTaskId =
        typeof goal.relatedTaskId === 'object' && '_id' in goal.relatedTaskId
          ? (goal.relatedTaskId as { _id: Types.ObjectId; status?: string })
          : null;

      const taskDoc =
        linkedTaskId?.status !== undefined
          ? linkedTaskId
          : await Task.findById(goal.relatedTaskId).select('status');

      targetSeconds = 1;
      achieved = taskDoc?.status === 'Completed';
      actualSeconds = achieved ? 1 : 0;
    } else {
      // Independent To-Do goal: completed manually by the user
      targetSeconds = 1;
      achieved = goal.status === 'Achieved';
      actualSeconds = achieved ? 1 : 0;
    }

    const remainingSeconds = Math.max(0, targetSeconds - actualSeconds);
    const completionPercentage =
      targetSeconds > 0
        ? Math.min(100, Math.round((actualSeconds / targetSeconds) * 100))
        : 0;

    // Evaluate status cleanly if deadline passed or already achieved
    let nextStatus = goal.status;
    if (achieved && goal.status === 'Active') {
      nextStatus = 'Achieved';
    } else if (goal.endDate < todayStr && goal.status === 'Active') {
      nextStatus = achieved ? 'Achieved' : 'Missed';
    }

    if (nextStatus !== goal.status) {
      goal.status = nextStatus;
      await goal.save();
    }

    enriched.push({
      _id: goal._id as Types.ObjectId,
      title: goal.title,
      description: goal.description,
      goalType: goal.goalType,
      trackingMode: goal.trackingMode,
      categoryId: goal.categoryId,
      relatedTaskId: goal.relatedTaskId,
      targetDuration: goal.targetDuration,
      startDate: goal.startDate,
      endDate: goal.endDate,
      status: nextStatus,
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
      progress: {
        targetSeconds,
        actualSeconds,
        remainingSeconds,
        completionPercentage,
        achieved,
      },
    });
  }

  return enriched;
}
