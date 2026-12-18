import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { Reminder } from '@/types';

const TOKEN_STORAGE_KEY = 'ticker_native_token';
const API_URL_STORAGE_KEY = 'ticker_native_api_url';
const NATIVE_REMINDER_CHANNEL_ID = 'ticker_reminders';

export const DEFAULT_NATIVE_API_URL =
  import.meta.env.VITE_NATIVE_API_URL || 'http://10.0.2.2:5000/api';

let cachedToken: string | null = null;
let cachedApiUrl: string | null = null;
let hydrated = false;
let backListenerBound = false;
let notificationSeq = 1;

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function isNativeAndroid(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export function normalizeApiUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_NATIVE_API_URL;
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

export function getNativeApiUrlSync(): string {
  if (!isNativePlatform()) return import.meta.env.VITE_API_URL || '/api';
  if (cachedApiUrl) return cachedApiUrl;
  try {
    const ls = localStorage.getItem(API_URL_STORAGE_KEY);
    if (ls) {
      cachedApiUrl = normalizeApiUrl(ls);
      return cachedApiUrl;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_NATIVE_API_URL;
}

export function getNativeAuthTokenSync(): string | null {
  if (!isNativePlatform()) return null;
  if (cachedToken) return cachedToken;
  try {
    const ls = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (ls) {
      cachedToken = ls;
      return ls;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export async function hydrateNativeStorage(): Promise<void> {
  if (!isNativePlatform() || hydrated) return;
  try {
    const [tokenRes, apiRes] = await Promise.all([
      Preferences.get({ key: TOKEN_STORAGE_KEY }),
      Preferences.get({ key: API_URL_STORAGE_KEY }),
    ]);

    if (tokenRes.value) {
      cachedToken = tokenRes.value;
      try {
        localStorage.setItem(TOKEN_STORAGE_KEY, tokenRes.value);
      } catch {
        // ignore
      }
    }

    if (apiRes.value) {
      const normalized = normalizeApiUrl(apiRes.value);
      cachedApiUrl = normalized;
      try {
        localStorage.setItem(API_URL_STORAGE_KEY, normalized);
      } catch {
        // ignore
      }
    }
  } catch {
    // Preferences plugin unavailable
  } finally {
    hydrated = true;
  }
}

export async function setNativeAuthToken(token: string): Promise<void> {
  if (!isNativePlatform()) return;
  cachedToken = token;
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore
  }
  await Preferences.set({ key: TOKEN_STORAGE_KEY, value: token }).catch(() => undefined);
}

export async function clearNativeAuthToken(): Promise<void> {
  if (!isNativePlatform()) return;
  cachedToken = null;
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
  await Preferences.remove({ key: TOKEN_STORAGE_KEY }).catch(() => undefined);
}

export async function setNativeApiUrl(rawUrl: string): Promise<string> {
  const normalized = normalizeApiUrl(rawUrl);
  cachedApiUrl = normalized;
  try {
    localStorage.setItem(API_URL_STORAGE_KEY, normalized);
  } catch {
    // ignore
  }
  if (isNativePlatform()) {
    await Preferences.set({ key: API_URL_STORAGE_KEY, value: normalized }).catch(() => undefined);
  }
  return normalized;
}

export async function syncStatusBarTheme(theme: 'light' | 'dark'): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({
      color: theme === 'dark' ? '#09090b' : '#f8fafc',
    });
  } catch {
    // ignore on platforms without StatusBar
  }
}

export async function initNativeShell(theme: 'light' | 'dark'): Promise<void> {
  if (!isNativePlatform()) return;

  await syncStatusBarTheme(theme);

  if (!backListenerBound) {
    backListenerBound = true;
    CapApp.addListener('backButton', ({ canGoBack }) => {
      const path = window.location.pathname;
      if (canGoBack && path !== '/' && path !== '/auth') {
        window.history.back();
      } else {
        CapApp.exitApp().catch(() => undefined);
      }
    }).catch(() => undefined);
  }

  // Hide splash smoothly after React mounts
  setTimeout(() => {
    SplashScreen.hide().catch(() => undefined);
  }, 150);
}

export async function requestNativeNotificationPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  if (!isNativePlatform()) return 'denied';
  try {
    const res = await LocalNotifications.requestPermissions();
    if (res.display === 'granted') return 'granted';
    if (res.display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'denied';
  }
}

function hashReminderNotificationId(reminderId: string): number {
  let hash = 0;
  for (let i = 0; i < reminderId.length; i += 1) {
    hash = (hash * 31 + reminderId.charCodeAt(i)) | 0;
  }
  return 100_000 + (Math.abs(hash) % 1_900_000_000);
}

async function ensureNativeReminderChannel(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await LocalNotifications.createChannel({
      id: NATIVE_REMINDER_CHANNEL_ID,
      name: 'Reminders & Alerts',
      description: 'Scheduled reminders and focus alerts from Ticker',
      importance: 4,
      visibility: 1,
    });
  } catch {
    // ignore channel errors
  }
}

export async function showNativeNotification(
  title: string,
  body: string,
  idOverride?: string | null
): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    let status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') {
      status = await LocalNotifications.requestPermissions();
    }
    if (status.display !== 'granted') return;

    await ensureNativeReminderChannel();
    const id = idOverride
      ? hashReminderNotificationId(idOverride)
      : notificationSeq++;
    if (notificationSeq >= 99_999) notificationSeq = 1;

    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title,
          body,
          channelId: NATIVE_REMINDER_CHANNEL_ID,
          schedule: { at: new Date(Date.now() + 250) },
        },
      ],
    });
  } catch {
    // ignore notification errors gracefully
  }
}

export async function syncNativeReminderNotifications(
  reminders: Reminder[],
  enabled: boolean
): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const existingReminderNotifications = pending.notifications
      .filter((item) => {
        const extra = item.extra as { kind?: string } | undefined;
        return extra?.kind === 'reminder' || item.id >= 100_000;
      })
      .map((item) => ({ id: item.id }));

    if (existingReminderNotifications.length > 0) {
      await LocalNotifications.cancel({ notifications: existingReminderNotifications });
    }

    if (!enabled || reminders.length === 0) return;

    const status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') return;

    await ensureNativeReminderChannel();
    const now = Date.now();
    const toSchedule = reminders
      .filter((r) => {
        if (r.status !== 'Pending' || r.notificationSent) return false;
        const triggerAt = new Date(r.remindAt).getTime();
        return Number.isFinite(triggerAt) && triggerAt > now;
      })
      .map((r) => ({
        id: hashReminderNotificationId(r._id),
        title: `Reminder: ${r.title}`,
        body: r.description || `Scheduled for ${r.date} at ${r.time}`,
        channelId: NATIVE_REMINDER_CHANNEL_ID,
        schedule: {
          at: new Date(r.remindAt),
          allowWhileIdle: true,
        },
        extra: {
          kind: 'reminder',
          reminderId: r._id,
        },
      }));

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // ignore native scheduling errors gracefully
  }
}
