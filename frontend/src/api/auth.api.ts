import { api } from './client';
import {
  clearNativeAuthToken,
  isNativePlatform,
  setNativeAuthToken,
} from '@/lib/native';
import { User } from '@/types';

interface AuthResponse {
  success: boolean;
  user: User;
  token?: string;
}

export const authApi = {
  async me(): Promise<User> {
    const { data } = await api.get<{ success: boolean; user: User }>('/auth/me');
    return data.user;
  },
  async login(payload: { email: string; password: string }): Promise<User> {
    const { data } = await api.post<AuthResponse>('/auth/login', payload);
    if (isNativePlatform() && data.token) {
      await setNativeAuthToken(data.token);
    }
    return data.user;
  },
  async register(payload: {
    name: string;
    email: string;
    password: string;
    timezone?: string;
  }): Promise<User> {
    const { data } = await api.post<AuthResponse>('/auth/register', payload);
    if (isNativePlatform() && data.token) {
      await setNativeAuthToken(data.token);
    }
    return data.user;
  },
  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } finally {
      await clearNativeAuthToken();
    }
  },
  async updateSettings(payload: Partial<Pick<User, 'name' | 'timezone' | 'theme' | 'pushNotificationsEnabled'>>): Promise<User> {
    const { data } = await api.put<{ success: boolean; user: User }>('/auth/settings', payload);
    return data.user;
  },
};
