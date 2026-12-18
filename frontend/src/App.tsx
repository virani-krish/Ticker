import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { TimerProvider } from '@/context/TimerContext';
import {
  hydrateNativeStorage,
  initNativeShell,
  isNativePlatform,
} from '@/lib/native';
import { ToastProvider } from '@/components/common/ToastProvider';
import { TickerLogo } from '@/components/common/TickerLogo';
import { AppLayout } from '@/components/layout/AppLayout';
import { ActiveTimerBanner } from '@/components/timer/ActiveTimerBanner';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { AuthPage } from '@/pages/AuthPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { TasksPage } from '@/pages/TasksPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { TimeTrackerPage } from '@/pages/TimeTrackerPage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { GoalsPage } from '@/pages/GoalsPage';
import { RemindersPage } from '@/pages/RemindersPage';
import { NotesPage } from '@/pages/NotesPage';
import { ActivityHistoryPage } from '@/pages/ActivityHistoryPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { Skeleton } from '@/components/ui/skeleton';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function AppRoutes() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="glow-card w-full max-w-sm rounded-[22px] border border-border/70 bg-card/90 p-6 text-center dark:bg-[#101014]/95">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#09090b] shadow-[0_0_24px_rgba(124,92,255,0.4)]">
            <TickerLogo className="h-full w-full" />
          </div>
          <p className="text-sm font-semibold tracking-tight">Loading Ticker</p>
          <p className="mt-1 text-xs text-muted-foreground">Preparing your workspace...</p>
          <div className="mt-5 space-y-2.5">
            <Skeleton className="h-2.5 w-3/4 mx-auto rounded-full" />
            <Skeleton className="h-2.5 w-1/2 mx-auto rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/auth" replace />} />
      </Routes>
    );
  }

  return (
    <TimerProvider>
      <Routes>
        <Route
          element={
            <AppLayout
              activeTimerBanner={<ActiveTimerBanner />}
              notificationBell={<NotificationBell />}
            />
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/time-tracker" element={<TimeTrackerPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/notes" element={<NotesPage />} />
          <Route path="/reminders" element={<RemindersPage />} />
          <Route path="/history" element={<ActivityHistoryPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/auth" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </TimerProvider>
  );
}

function NativeBootstrap({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  const [ready, setReady] = useState(() => !isNativePlatform());

  useEffect(() => {
    let active = true;
    const boot = async () => {
      await hydrateNativeStorage();
      await initNativeShell(theme);
      if (active) setReady(true);
    };
    boot().catch(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#09090b] shadow-[0_0_24px_rgba(124,92,255,0.4)]">
          <TickerLogo className="h-full w-full" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <NativeBootstrap>
            <AuthProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </AuthProvider>
          </NativeBootstrap>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
