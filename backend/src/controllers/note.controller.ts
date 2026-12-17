import { NextFunction, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { Category } from '../models/Category.model.js';
import { Note } from '../models/Note.model.js';
import { Task } from '../models/Task.model.js';
import { AppError } from '../utils/AppError.js';

export const createNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(180),
  content: z.string().max(10000).optional().default(''),
  categoryId: z.string().nullable().optional(),
  relatedTaskId: z.string().nullable().optional(),
  color: z.enum(['none', 'purple', 'blue', 'green', 'orange']).optional().default('none'),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).optional().default([]),
  isPinned: z.boolean().optional().default(false),
});

export const updateNoteSchema = createNoteSchema.partial();

function sanitizeTags(tags: string[] | undefined): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of tags) {
    const t = raw.trim().toLowerCase();
    if (t && !seen.has(t)) {
      seen.add(t);
      cleaned.push(t);
    }
  }
  return cleaned.slice(0, 12);
}

export async function getNotes(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const filter: Record<string, unknown> = { userId };

    const { search, categoryId, pinned } = req.query;

    if (typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ title: regex }, { content: regex }, { tags: regex }];
    }

    if (typeof categoryId === 'string' && categoryId) {
      if (!Types.ObjectId.isValid(categoryId)) {
        return next(new AppError('Invalid categoryId filter', 400));
      }
      filter.categoryId = new Types.ObjectId(categoryId);
    }

    if (pinned === 'true') {
      filter.isPinned = true;
    }

    const notes = await Note.find(filter)
      .populate('categoryId', 'name color icon')
      .populate('relatedTaskId', 'title status')
      .sort({ isPinned: -1, updatedAt: -1 });

    const allNotes =
      filter.$or || filter.categoryId || filter.isPinned
        ? await Note.find({ userId }).select('isPinned relatedTaskId tags')
        : notes;

    const total = allNotes.length;
    const pinnedCount = allNotes.filter((n) => n.isPinned).length;
    const linkedCount = allNotes.filter(
      (n) => Boolean(n.relatedTaskId) || (n.tags && n.tags.length > 0)
    ).length;

    res.json({
      success: true,
      notes,
      stats: { total, pinned: pinnedCount, linked: linkedCount },
    });
  } catch (err) {
    next(err);
  }
}

export async function createNote(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = req.body as z.infer<typeof createNoteSchema>;

    if (data.categoryId) {
      const cat = await Category.findOne({ _id: data.categoryId, userId: req.user!._id });
      if (!cat) return next(new AppError('Category not found', 400));
    }

    if (data.relatedTaskId) {
      const task = await Task.findOne({ _id: data.relatedTaskId, userId: req.user!._id });
      if (!task) return next(new AppError('Linked task not found', 400));
    }

    const note = await Note.create({
      userId: req.user!._id,
      title: data.title,
      content: data.content,
      categoryId: data.categoryId || null,
      relatedTaskId: data.relatedTaskId || null,
      color: data.color,
      tags: sanitizeTags(data.tags),
      isPinned: data.isPinned,
    });

    const populated = await Note.findById(note._id)
      .populate('categoryId', 'name color icon')
      .populate('relatedTaskId', 'title status');

    res.status(201).json({ success: true, note: populated });
  } catch (err) {
    next(err);
  }
}

export async function updateNote(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const note = await Note.findOne({ _id: req.params.id, userId: req.user!._id });
    if (!note) return next(new AppError('Note not found', 404));

    const updates = req.body as z.infer<typeof updateNoteSchema>;

    if (updates.categoryId) {
      const cat = await Category.findOne({ _id: updates.categoryId, userId: req.user!._id });
      if (!cat) return next(new AppError('Category not found', 400));
    }

    if (updates.relatedTaskId) {
      const task = await Task.findOne({ _id: updates.relatedTaskId, userId: req.user!._id });
      if (!task) return next(new AppError('Linked task not found', 400));
    }

    if (updates.title !== undefined) note.title = updates.title;
    if (updates.content !== undefined) note.content = updates.content;
    if (updates.color !== undefined) note.color = updates.color;
    if (updates.isPinned !== undefined) note.isPinned = updates.isPinned;
    if (updates.tags !== undefined) note.tags = sanitizeTags(updates.tags);
    if (updates.categoryId !== undefined) note.categoryId = updates.categoryId ? new Types.ObjectId(updates.categoryId) : null;
    if (updates.relatedTaskId !== undefined) {
      note.relatedTaskId = updates.relatedTaskId ? new Types.ObjectId(updates.relatedTaskId) : null;
    }

    await note.save();

    const populated = await Note.findById(note._id)
      .populate('categoryId', 'name color icon')
      .populate('relatedTaskId', 'title status');

    res.json({ success: true, note: populated });
  } catch (err) {
    next(err);
  }
}

export async function deleteNote(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const note = await Note.findOneAndDelete({ _id: req.params.id, userId: req.user!._id });
    if (!note) return next(new AppError('Note not found', 404));
    res.json({ success: true, message: 'Note deleted' });
  } catch (err) {
    next(err);
  }
}
