import mongoose, { Document, Schema, Types } from 'mongoose';

export type GoalType = 'Daily' | 'Weekly';
export type GoalTrackingMode = 'todo' | 'task';
export type GoalStatus = 'Active' | 'Achieved' | 'Missed';

export interface IGoal extends Document {
  userId: Types.ObjectId;
  title: string;
  description: string;
  goalType: GoalType;
  trackingMode: GoalTrackingMode;
  categoryId?: Types.ObjectId | null;
  relatedTaskId?: Types.ObjectId | null;
  targetDuration: number; // legacy field kept optional for existing records
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: GoalStatus;
  createdAt: Date;
  updatedAt: Date;
}

const goalSchema = new Schema<IGoal>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    goalType: { type: String, enum: ['Daily', 'Weekly'], required: true },
    trackingMode: { type: String, enum: ['todo', 'task'], default: 'todo' },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    relatedTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    targetDuration: { type: Number, default: 0, min: 0 },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    status: { type: String, enum: ['Active', 'Achieved', 'Missed'], default: 'Active' },
  },
  { timestamps: true }
);

goalSchema.index({ userId: 1, goalType: 1, startDate: 1, endDate: 1 });

export const Goal = mongoose.model<IGoal>('Goal', goalSchema);
