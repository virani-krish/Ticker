import { Types } from 'mongoose';
import { Category } from '../models/Category.model.js';

const DEFAULT_CATEGORIES = [
  {
    name: 'Learning',
    description: 'Courses, reading, tutorials, and skill acquisition',
    color: '#6366f1',
    icon: 'BookOpen',
    status: 'Active' as const,
  },
  {
    name: 'Development',
    description: 'Coding, system design, debugging, and project building',
    color: '#10b981',
    icon: 'Code2',
    status: 'Active' as const,
  },
  {
    name: 'Entertainment',
    description: 'Movies, gaming, music, and intentional leisure',
    color: '#f59e0b',
    icon: 'Gamepad2',
    status: 'Active' as const,
  },
];

export async function seedDefaultCategories(userId: Types.ObjectId): Promise<void> {
  const existingCount = await Category.countDocuments({ userId });
  if (existingCount > 0) return;

  await Category.insertMany(
    DEFAULT_CATEGORIES.map((cat) => ({
      ...cat,
      userId,
    }))
  );
}
