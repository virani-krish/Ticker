import { NextFunction, Response } from 'express';
import { z } from 'zod';
import { Category } from '../models/Category.model.js';
import { Task } from '../models/Task.model.js';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/AppError.js';

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(250).optional().default(''),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid 6-digit hex code')
    .default('#6366f1'),
  icon: z.string().trim().min(1).max(40).default('Folder'),
  status: z.enum(['Active', 'Inactive']).optional().default('Active'),
});

export const updateCategorySchema = createCategorySchema.partial();

export async function getCategories(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filter: Record<string, unknown> = { userId: req.user!._id };
    if (req.query.status === 'Active' || req.query.status === 'Inactive') {
      filter.status = req.query.status;
    }

    const categories = await Category.find(filter).sort({ createdAt: 1 });
    res.json({ success: true, categories });
  } catch (err) {
    next(err);
  }
}

export async function createCategory(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = req.body as z.infer<typeof createCategorySchema>;
    const existing = await Category.findOne({
      userId: req.user!._id,
      name: { $regex: new RegExp(`^${data.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });
    if (existing) {
      return next(new AppError('Category with this name already exists', 409));
    }

    const category = await Category.create({
      ...data,
      userId: req.user!._id,
    });
    res.status(201).json({ success: true, category });
  } catch (err) {
    next(err);
  }
}

export async function updateCategory(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updates = req.body as z.infer<typeof updateCategorySchema>;
    const category = await Category.findOne({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!category) {
      return next(new AppError('Category not found', 404));
    }

    if (updates.name && updates.name.toLowerCase() !== category.name.toLowerCase()) {
      const duplicate = await Category.findOne({
        userId: req.user!._id,
        _id: { $ne: category._id },
        name: {
          $regex: new RegExp(`^${updates.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        },
      });
      if (duplicate) {
        return next(new AppError('Category with this name already exists', 409));
      }
    }

    Object.assign(category, updates);
    await category.save();

    res.json({ success: true, category });
  } catch (err) {
    next(err);
  }
}

export async function deleteCategory(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!category) {
      return next(new AppError('Category not found', 404));
    }

    const linkedTasksCount = await Task.countDocuments({
      userId: req.user!._id,
      categoryId: category._id,
    });
    if (linkedTasksCount > 0) {
      return next(
        new AppError(
          `Cannot delete category while ${linkedTasksCount} task(s) are assigned to it. Deactivate it or reassign tasks first.`,
          400
        )
      );
    }

    await category.deleteOne();
    res.json({ success: true, message: 'Category deleted' });
  } catch (err) {
    next(err);
  }
}
