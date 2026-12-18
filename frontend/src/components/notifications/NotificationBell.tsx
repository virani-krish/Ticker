import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import { notificationsApi } from '@/api/notifications.api';
import { useAuth } from '@/context/AuthContext';
import { isNativePlatform, showNativeNotification } from '@/lib/native';
import { hasActiveWebPushSubscription } from '@/lib/webPush';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function NotificationBell() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationsApi.list,
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  // Trigger browser push notification for newly arrived unread notifications
  useEffect(() => {
    if (!data) return;
    if (!initializedRef.current) {
      notifications.forEach((n) => seenIdsRef.current.add(n._id));
      initializedRef.current = true;
      return;
    }

    let cancelled = false;
    const notifyNew = async () => {
      const pushSubscribed = !isNativePlatform()
        ? await hasActiveWebPushSubscription()
        : false;
      if (cancelled) return;

      for (const n of notifications) {
        if (!seenIdsRef.current.has(n._id)) {
          seenIdsRef.current.add(n._id);
          if (!n.isRead && user?.pushNotificationsEnabled) {
            if (isNativePlatform()) {
              showNativeNotification(
                n.title,
                n.message,
                n.relatedReminderId || n._id
              ).catch(() => undefined);
            } else if (
              !pushSubscribed &&
              typeof window !== 'undefined' &&
              'Notification' in window &&
              window.Notification.permission === 'granted'
            ) {
              new window.Notification(n.title, {
                body: n.message,
                icon: '/ticker-logo.png',
                tag: n._id,
              });
            }
          }
        }
      }
    };

    notifyNew().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [data, notifications, user?.pushNotificationsEnabled]);

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-8 w-8 rounded-lg border border-border/50 bg-background/50 hover:border-primary/40 dark:border-white/[0.08] dark:bg-white/[0.03]"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground shadow-sm">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="glass-panel z-50 w-[calc(100vw-1.5rem)] max-w-80 rounded-2xl border bg-popover/95 p-3 text-popover-foreground backdrop-blur-xl"
        >
          <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-2 dark:border-white/[0.08]">
            <span className="text-sm font-semibold">Notifications</span>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => markAllMutation.mutate()}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </Button>
            )}
          </div>

          <div className="max-h-72 space-y-1.5 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => !n.isRead && markReadMutation.mutate(n._id)}
                  className={`w-full rounded-lg border p-2.5 text-left text-xs transition-colors ${
                    n.isRead ? 'opacity-65 bg-background' : 'bg-primary/5 border-primary/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{n.title}</span>
                    {!n.isRead && <Badge className="h-4 px-1 text-[9px]">New</Badge>}
                  </div>
                  <p className="mt-1 text-muted-foreground line-clamp-2">{n.message}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </button>
              ))
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
