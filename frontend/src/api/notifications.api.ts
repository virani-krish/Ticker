import { api } from './client';
import { AppNotification } from '@/types';

export const notificationsApi = {
  async list(): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
    const { data } = await api.get<{
      success: boolean;
      notifications: AppNotification[];
      unreadCount: number;
    }>('/notifications');
    return { notifications: data.notifications, unreadCount: data.unreadCount };
  },
  async markRead(id: string): Promise<void> {
    await api.patch(`/notifications/${id}/read`);
  },
  async markAllRead(): Promise<void> {
    await api.patch('/notifications/read-all');
  },
};
