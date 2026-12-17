import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const TOKEN_STORAGE_KEY = 'productivity_os_native_token';
const API_URL_STORAGE_KEY = 'productivity_os_native_api_url';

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

export async function showNativeNotification(title: string, body: string): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    let status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') {
      status = await LocalNotifications.requestPermissions();
    }
    if (status.display !== 'granted') return;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: notificationSeq++,
          title,
          body,
          schedule: { at: new Date(Date.now() + 250) },
        },
      ],
    });
  } catch {
    // ignore notification errors gracefully
  }
}
