import { api } from './client';
import { Task, TaskPriority, TaskStatus, TimeSession } from '@/types';

export interface TaskFilters {
  search?: string;
  categoryId?: string;
  status?: string;
  priority?: string;
  date?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface TaskInput {
  title: string;
  description?: string;
  categoryId: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  scheduledDate?: string | null;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  dueDate?: string | null;
  estimatedDuration?: number;
}

export const tasksApi = {
  async list(filters?: TaskFilters): Promise<Task[]> {
    const { data } = await api.get<{ success: boolean; tasks: Task[] }>('/tasks', {
      params: filters,
    });
    return data.tasks;
  },
  async getById(id: string): Promise<{ task: Task; sessions: TimeSession[] }> {
    const { data } = await api.get<{ success: boolean; task: Task; sessions: TimeSession[] }>(
      `/tasks/${id}`
    );
    return { task: data.task, sessions: data.sessions };
  },
  async create(payload: TaskInput): Promise<Task> {
    const { data } = await api.post<{ success: boolean; task: Task }>('/tasks', payload);
    return data.task;
  },
  async update(id: string, payload: Partial<TaskInput>): Promise<Task> {
    const { data } = await api.put<{ success: boolean; task: Task }>(`/tasks/${id}`, payload);
    return data.task;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/tasks/${id}`);
  },
};
