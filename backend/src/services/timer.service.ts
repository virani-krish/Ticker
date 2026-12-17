import { Types } from 'mongoose';
import { Task } from '../models/Task.model.js';
import { TimeSession, ITimeSession } from '../models/TimeSession.model.js';
import { AppError } from '../utils/AppError.js';

export async function recalculateTaskActualTime(taskId: Types.ObjectId): Promise<number> {
  const agg = await TimeSession.aggregate<{ total: number }>([
    { $match: { taskId, status: 'completed' } },
    { $group: { _id: null, total: { $sum: '$duration' } } },
  ]);
  const totalSeconds = agg[0]?.total ?? 0;
  await Task.findByIdAndUpdate(taskId, { actualTimeSpent: totalSeconds });
  return totalSeconds;
}

export async function closeSessionAndSyncTask(
  session: ITimeSession,
  nextTaskStatus: 'Paused' | 'Completed' = 'Paused'
): Promise<ITimeSession> {
  const endTime = new Date();
  const durationSeconds = Math.max(
    0,
    Math.floor((endTime.getTime() - session.startTime.getTime()) / 1000)
  );

  session.endTime = endTime;
  session.duration = durationSeconds;
  session.status = 'completed';
  await session.save();

  const totalSeconds = await recalculateTaskActualTime(session.taskId);
  const taskUpdate: Record<string, unknown> = {
    actualTimeSpent: totalSeconds,
    status: nextTaskStatus,
  };
  if (nextTaskStatus === 'Completed') {
    taskUpdate.completedAt = endTime;
  }
  await Task.findByIdAndUpdate(session.taskId, taskUpdate);

  return session;
}

export async function getActiveSessionForUser(userId: Types.ObjectId) {
  return TimeSession.findOne({ userId, status: 'active' })
    .populate('taskId', 'title status priority actualTimeSpent categoryId')
    .populate('categoryId', 'name color icon');
}

export async function startTaskTimer(
  userId: Types.ObjectId,
  taskId: string,
  forceSwitch = false
) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) {
    throw new AppError('Task not found', 404);
  }
  if (task.status === 'Completed') {
    throw new AppError('Cannot start timer on a completed task. Reopen it first.', 400);
  }

  const existingActive = await TimeSession.findOne({ userId, status: 'active' }).populate(
    'taskId',
    'title'
  );

  if (existingActive) {
    if (existingActive.taskId._id.toString() === task._id.toString()) {
      return { session: existingActive, switchedFromTask: null };
    }

    if (!forceSwitch) {
      const activeTaskDoc = existingActive.taskId as unknown as {
        _id: Types.ObjectId;
        title: string;
      };
      throw new AppError(
        `Another task "${activeTaskDoc.title}" is currently running. Stop it first to start this task.`,
        409,
        {
          code: 'ACTIVE_TIMER_CONFLICT',
          activeTaskId: activeTaskDoc._id,
          activeTaskTitle: activeTaskDoc.title,
          activeSessionId: existingActive._id,
        }
      );
    }

    await closeSessionAndSyncTask(existingActive, 'Paused');
  }

  const session = await TimeSession.create({
    userId,
    taskId: task._id,
    categoryId: task.categoryId,
    startTime: new Date(),
    endTime: null,
    duration: 0,
    sessionType: 'automatic',
    status: 'active',
  });

  task.status = 'In Progress';
  await task.save();

  const populated = await TimeSession.findById(session._id)
    .populate('taskId', 'title status priority actualTimeSpent categoryId')
    .populate('categoryId', 'name color icon');

  return { session: populated, switchedFromTask: existingActive?.taskId ?? null };
}

export async function pauseOrStopTaskTimer(
  userId: Types.ObjectId,
  taskId: string,
  completeTask = false
) {
  const session = await TimeSession.findOne({
    userId,
    taskId: new Types.ObjectId(taskId),
    status: 'active',
  });

  if (!session) {
    throw new AppError('No active timer session found for this task', 400);
  }

  const closed = await closeSessionAndSyncTask(
    session,
    completeTask ? 'Completed' : 'Paused'
  );
  const updatedTask = await Task.findById(taskId).populate('categoryId', 'name color icon');

  return { session: closed, task: updatedTask };
}
