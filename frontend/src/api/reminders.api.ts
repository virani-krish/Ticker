import { api } from './client';
import { Reminder } from '@/types';

export interface ReminderInput {
  title: string;
  description?: string;
  date: string;
  time: string;
  recurrence: 'None' | 'Daily' | 'Weekly' | 'Monthly';
  relatedTaskId?: string | null;
  status?: 'Pending' | 'Completed';
}

export const remindersApi = {
  async list(status?: 'Pending' | 'Completed'): Promise<Reminder[]> {
    const { data } = await api.get<{ success: boolean; reminders: Reminder[] }>('/reminders', {
      params: status ? { status } : undefined,
    });
    return data.reminders;
  },
  async create(payload: ReminderInput): Promise<Reminder> {
    const { data } = await api.post<{ success: boolean; reminder: Reminder }>(
      '/reminders',
      payload
    );
    return data.reminder;
  },
  async update(id: string, payload: Partial<ReminderInput>): Promise<Reminder> {
    const { data } = await api.put<{ success: boolean; reminder: Reminder }>(
      `/reminders/${id}`,
      payload
    );
    return data.reminder;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/reminders/${id}`);
  },
};
