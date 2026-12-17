import mongoose, { Document, Schema, Types } from 'mongoose';

export type RecurrenceType = 'None' | 'Daily' | 'Weekly' | 'Monthly';
export type ReminderStatus = 'Pending' | 'Completed';

export interface IReminder extends Document {
  userId: Types.ObjectId;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  remindAt: Date; // UTC timestamp
  recurrence: RecurrenceType;
  relatedTaskId?: Types.ObjectId | null;
  status: ReminderStatus;
  notificationSent: boolean;
  lastTriggeredAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const reminderSchema = new Schema<IReminder>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    date: { type: String, required: true },
    time: { type: String, required: true },
    remindAt: { type: Date, required: true },
    recurrence: {
      type: String,
      enum: ['None', 'Daily', 'Weekly', 'Monthly'],
      default: 'None',
    },
    relatedTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    status: { type: String, enum: ['Pending', 'Completed'], default: 'Pending' },
    notificationSent: { type: Boolean, default: false },
    lastTriggeredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

reminderSchema.index({ status: 1, remindAt: 1 });
reminderSchema.index({ userId: 1, date: 1 });

export const Reminder = mongoose.model<IReminder>('Reminder', reminderSchema);
