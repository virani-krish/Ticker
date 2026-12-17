import axios from 'axios';
import {
  getNativeApiUrlSync,
  getNativeAuthTokenSync,
  isNativePlatform,
} from '@/lib/native';

export const api = axios.create({
  baseURL: isNativePlatform()
    ? getNativeApiUrlSync()
    : import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (isNativePlatform()) {
    config.baseURL = getNativeApiUrlSync();
    config.headers.set('X-Capacitor-Native', 'true');
    const token = getNativeAuthTokenSync();
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return config;
});

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    return data?.message || error.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
