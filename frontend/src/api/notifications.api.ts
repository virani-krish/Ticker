import { api } from './client';
import { AppNotification } from '@/types';

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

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
  async getPushConfig(): Promise<{ enabled: boolean; publicKey: string | null }> {
    const { data } = await api.get<{
      success: boolean;
      enabled: boolean;
      publicKey: string | null;
    }>('/notifications/push/config');
    return { enabled: data.enabled, publicKey: data.publicKey };
  },
  async subscribePush(payload: PushSubscriptionPayload): Promise<void> {
    await api.post('/notifications/push/subscribe', payload);
  },
  async unsubscribePush(endpoint: string): Promise<void> {
    await api.post('/notifications/push/unsubscribe', { endpoint });
  },
  async sendTestPush(): Promise<{ sent: number; failed: number }> {
    const { data } = await api.post<{ success: boolean; sent: number; failed: number }>(
      '/notifications/push/test'
    );
    return { sent: data.sent, failed: data.failed };
  },
};
