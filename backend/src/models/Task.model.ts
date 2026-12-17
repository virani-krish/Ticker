import mongoose, { Document, Schema, Types } from 'mongoose';

export type TaskPriority = 'Low' | 'Medium' | 'High';
export type TaskStatus = 'Pending' | 'In Progress' | 'Paused' | 'Completed';

export interface ITask extends Document {
  userId: Types.ObjectId;
  title: string;
  description: string;
  categoryId: Types.ObjectId;
  priority: TaskPriority;
  status: TaskStatus;
  scheduledDate?: string | null; // YYYY-MM-DD in user's local calendar
  scheduledStartTime?: string | null; // HH:mm
  scheduledEndTime?: string | null; // HH:mm
  dueDate?: Date | null;
  estimatedDuration: number; // in minutes
  actualTimeSpent: number; // in seconds (computed from TimeSession)
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Paused', 'Completed'],
      default: 'Pending',
    },
    scheduledDate: { type: String, default: null },
    scheduledStartTime: { type: String, default: null },
    scheduledEndTime: { type: String, default: null },
    dueDate: { type: Date, default: null },
    estimatedDuration: { type: Number, default: 0, min: 0 },
    actualTimeSpent: { type: Number, default: 0, min: 0 },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

taskSchema.index({ userId: 1, status: 1 });
taskSchema.index({ userId: 1, categoryId: 1 });
taskSchema.index({ userId: 1, scheduledDate: 1 });

export const Task = mongoose.model<ITask>('Task', taskSchema);
