import mongoose, { Document, Schema, Types } from 'mongoose';

export type NotificationType = 'reminder' | 'goal' | 'system';

export interface INotification extends Document {
  userId: Types.ObjectId;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  relatedTaskId?: Types.ObjectId | null;
  relatedReminderId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    type: { type: String, enum: ['reminder', 'goal', 'system'], default: 'reminder' },
    isRead: { type: Boolean, default: false },
    relatedTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    relatedReminderId: { type: Schema.Types.ObjectId, ref: 'Reminder', default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
