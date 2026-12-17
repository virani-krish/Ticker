import mongoose, { Document, Schema, Types } from 'mongoose';

export type SessionType = 'automatic' | 'manual';
export type SessionStatus = 'active' | 'completed';

export interface ITimeSession extends Document {
  userId: Types.ObjectId;
  taskId: Types.ObjectId;
  categoryId: Types.ObjectId;
  startTime: Date;
  endTime: Date | null;
  duration: number; // seconds
  sessionType: SessionType;
  status: SessionStatus;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const timeSessionSchema = new Schema<ITimeSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, default: null },
    duration: { type: Number, default: 0, min: 0 },
    sessionType: { type: String, enum: ['automatic', 'manual'], default: 'automatic' },
    status: { type: String, enum: ['active', 'completed'], default: 'active' },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

// Enforces strictly one active timer per user at the database level
timeSessionSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);
timeSessionSchema.index({ userId: 1, startTime: -1 });
timeSessionSchema.index({ userId: 1, categoryId: 1, startTime: -1 });

export const TimeSession = mongoose.model<ITimeSession>('TimeSession', timeSessionSchema);
