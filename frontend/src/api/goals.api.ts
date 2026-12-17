import { api } from './client';
import { Goal } from '@/types';

export interface GoalInput {
  title: string;
  description?: string;
  goalType: 'Daily' | 'Weekly';
  trackingMode?: 'todo' | 'task';
  categoryId?: string | null;
  relatedTaskId?: string | null;
  targetDuration?: number;
  startDate: string;
  endDate: string;
  status?: 'Active' | 'Achieved' | 'Missed';
}

export interface GoalStats {
  total: number;
  achieved: number;
  active: number;
  missed: number;
  achievementRate: number;
}

export const goalsApi = {
  async list(): Promise<{ goals: Goal[]; stats: GoalStats }> {
    const { data } = await api.get<{ success: boolean; goals: Goal[]; stats: GoalStats }>(
      '/goals'
    );
    return { goals: data.goals, stats: data.stats };
  },
  async create(payload: GoalInput): Promise<Goal> {
    const { data } = await api.post<{ success: boolean; goal: Goal }>('/goals', payload);
    return data.goal;
  },
  async update(id: string, payload: Partial<GoalInput>): Promise<Goal> {
    const { data } = await api.put<{ success: boolean; goal: Goal }>(`/goals/${id}`, payload);
    return data.goal;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/goals/${id}`);
  },
};
