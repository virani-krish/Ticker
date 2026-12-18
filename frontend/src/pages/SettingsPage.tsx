import { useState } from 'react';
import { BellRing, Save, Send } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { getApiErrorMessage } from '@/api/client';
import { notificationsApi } from '@/api/notifications.api';
import { remindersApi } from '@/api/reminders.api';
import { PageHeader } from '@/components/common/PageHeader';
import { ServerUrlConfig } from '@/components/common/ServerUrlConfig';
import { useToast } from '@/components/common/ToastProvider';
import {
  isNativePlatform,
  requestNativeNotificationPermission,
  showNativeNotification,
  syncNativeReminderNotifications,
} from '@/lib/native';
import { subscribeWebPush } from '@/lib/webPush';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export function SettingsPage() {
  const { user, updateSettings } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Kolkata');
  const [pushEnabled, setPushEnabled] = useState(user?.pushNotificationsEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        name,
        timezone,
        theme,
        pushNotificationsEnabled: pushEnabled,
      });
      toast({ title: 'Settings saved', variant: 'success' });
    } catch (err) {
      toast({ title: 'Failed to save settings', description: getApiErrorMessage(err), variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleRequestNotification = async () => {
    if (isNativePlatform()) {
      const perm = await requestNativeNotificationPermission();
      if (perm === 'granted') {
        remindersApi
          .list()
          .then((list) => syncNativeReminderNotifications(list, pushEnabled))
          .catch(() => undefined);
      }
      toast({
        title: perm === 'granted' ? 'Android notifications enabled' : `Permission: ${perm}`,
        variant: perm === 'granted' ? 'success' : 'info',
      });
      return;
    }

    const res = await subscribeWebPush(true);
    if (res.ok) {
      toast({ title: 'Browser push notifications enabled', variant: 'success' });
      return;
    }
    if (res.reason === 'unsupported') {
      toast({ title: 'Push notifications unsupported in this browser', variant: 'error' });
    } else if (res.reason === 'denied') {
      toast({ title: 'Notification permission blocked in browser settings', variant: 'error' });
    } else if (res.reason === 'server-unconfigured') {
      toast({
        title: 'Permission granted, but VAPID keys are not configured on server',
        variant: 'info',
      });
    } else if (res.reason === 'default') {
      toast({ title: 'Notification permission dismissed', variant: 'info' });
    } else {
      toast({ title: 'Could not subscribe to push notifications', variant: 'error' });
    }
  };

  const handleTestNotification = async () => {
    setTestingPush(true);
    try {
      if (isNativePlatform()) {
        await showNativeNotification(
          'Ticker Notification Test',
          'Android local notifications are working properly.',
          'ticker-test-alert'
        );
        toast({ title: 'Test notification triggered on device', variant: 'success' });
        return;
      }

      const subRes = await subscribeWebPush(true);
      if (!subRes.ok) {
        toast({
          title: 'Enable browser notification permission first',
          variant: 'info',
        });
        return;
      }

      const result = await notificationsApi.sendTestPush();
      if (result.sent > 0) {
        toast({ title: 'Test push notification sent', variant: 'success' });
      } else {
        toast({
          title: 'No active push subscription received the alert',
          description: 'Make sure Browser Push Alerts is enabled and saved.',
          variant: 'info',
        });
      }
    } catch (err) {
      toast({
        title: 'Failed to send test push',
        description: getApiErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setTestingPush(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader
        title="Settings"
        description="Configure your profile, timezone boundaries, theme, and notification preferences."
      />

      <form onSubmit={handleSave} className="space-y-4">
        <Card className="rounded-[22px]">
          <CardHeader>
            <CardTitle>Profile & Timezone</CardTitle>
            <CardDescription>
              Daily/weekly analytics and reminders use your configured timezone.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-name">Display Name</Label>
              <Input
                id="set-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-email">Email</Label>
              <Input id="set-email" value={user?.email || ''} disabled />
            </div>

            <div className="space-y-1.5">
              <Label>Timezone</Label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px]">
          <CardHeader>
            <CardTitle>Appearance & Notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="glow-box flex items-center justify-between rounded-xl border border-border/60 bg-muted/30 p-3.5 dark:bg-white/[0.03]">
              <div>
                <p className="text-sm font-medium">Dark Mode</p>
                <p className="text-xs text-muted-foreground">
                  Toggle between dark and light workspace themes
                </p>
              </div>
              <Switch
                checked={theme === 'dark'}
                onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
              />
            </div>

            <div className="glow-box flex items-center justify-between rounded-xl border border-border/60 bg-muted/30 p-3.5 dark:bg-white/[0.03]">
              <div>
                <p className="text-sm font-medium">Browser Push Alerts</p>
                <p className="text-xs text-muted-foreground">
                  Show desktop notifications when reminders fire
                </p>
              </div>
              <Switch checked={pushEnabled} onCheckedChange={setPushEnabled} />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleRequestNotification}>
                <BellRing className="h-4 w-4" />
                {isNativePlatform()
                  ? 'Grant Android Notification Permission'
                  : 'Enable Browser Push Notifications'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={testingPush}
                onClick={handleTestNotification}
              >
                <Send className="h-4 w-4" />
                {testingPush ? 'Sending...' : 'Send Test Push'}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Button
          type="submit"
          disabled={saving}
          className="rounded-full bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-5 font-semibold text-white shadow-md shadow-primary/25 hover:opacity-95"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </Button>
      </form>

      {isNativePlatform() && (
        <Card className="rounded-[22px]">
          <CardHeader>
            <CardTitle>Android Server Connection</CardTitle>
            <CardDescription>
              Configure which backend API this Android app connects to without rebuilding the APK.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ServerUrlConfig
              onSaved={() => toast({ title: 'Server URL updated', variant: 'success' })}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
