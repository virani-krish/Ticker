import mongoose, { Document, Schema, Types } from 'mongoose';

export type NoteColor = 'none' | 'purple' | 'blue' | 'green' | 'orange';

export interface INote extends Document {
  userId: Types.ObjectId;
  title: string;
  content: string;
  categoryId?: Types.ObjectId | null;
  relatedTaskId?: Types.ObjectId | null;
  color: NoteColor;
  tags: string[];
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    content: { type: String, default: '', maxlength: 10000 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    relatedTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    color: {
      type: String,
      enum: ['none', 'purple', 'blue', 'green', 'orange'],
      default: 'none',
    },
    tags: { type: [String], default: [] },
    isPinned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

noteSchema.index({ userId: 1, isPinned: -1, updatedAt: -1 });

export const Note = mongoose.model<INote>('Note', noteSchema);
