import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Bell, BellRing, CheckCircle2, Edit2, Plus, Trash2 } from 'lucide-react';
import { remindersApi } from '@/api/reminders.api';
import { tasksApi } from '@/api/tasks.api';
import { getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import {
  isNativePlatform,
  requestNativeNotificationPermission,
  syncNativeReminderNotifications,
} from '@/lib/native';
import { subscribeWebPush } from '@/lib/webPush';
import { Reminder } from '@/types';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastProvider';
import { AuroraCard } from '@/components/ui/aurora-card';
import { getLocalDateIso } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

const reminderSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  description: z.string().trim().max(1000).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date is required'),
  time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Time is required'),
  recurrence: z.enum(['None', 'Daily', 'Weekly', 'Monthly']),
  relatedTaskId: z.string().optional(),
});

type ReminderFormValues = z.infer<typeof reminderSchema>;

export function RemindersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Reminder | null>(null);
  const [pushPerm, setPushPerm] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'default'
  );

  const { data: reminders = [], isLoading } = useQuery({
    queryKey: ['reminders'],
    queryFn: () => remindersApi.list(),
  });

  useEffect(() => {
    if (!isNativePlatform() || !user) return;
    syncNativeReminderNotifications(
      reminders,
      Boolean(user.pushNotificationsEnabled)
    ).catch(() => undefined);
  }, [reminders, user]);

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
  });

  const form = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderSchema),
    defaultValues: {
      title: '',
      description: '',
      date: getLocalDateIso(),
      time: '09:00',
      recurrence: 'None',
      relatedTaskId: 'none',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      title: '',
      description: '',
      date: getLocalDateIso(),
      time: '09:00',
      recurrence: 'None',
      relatedTaskId: 'none',
    });
    setModalOpen(true);
  };

  const openEdit = (rem: Reminder) => {
    setEditing(rem);
    const tId = rem.relatedTaskId
      ? typeof rem.relatedTaskId === 'string'
        ? rem.relatedTaskId
        : rem.relatedTaskId._id
      : 'none';
    form.reset({
      title: rem.title,
      description: rem.description || '',
      date: rem.date,
      time: rem.time,
      recurrence: rem.recurrence,
      relatedTaskId: tId,
    });
    setModalOpen(true);
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['reminders'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
  };

  const saveMutation = useMutation({
    mutationFn: (vals: ReminderFormValues) => {
      const payload = {
        ...vals,
        time: vals.time.length >= 5 ? vals.time.slice(0, 5) : vals.time,
        relatedTaskId: vals.relatedTaskId && vals.relatedTaskId !== 'none' ? vals.relatedTaskId : null,
      };
      return editing
        ? remindersApi.update(editing._id, payload)
        : remindersApi.create(payload);
    },
    onSuccess: () => {
      invalidate();
      toast({ title: editing ? 'Reminder updated' : 'Reminder created', variant: 'success' });
      setModalOpen(false);
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const completeMutation = useMutation({
    mutationFn: (rem: Reminder) =>
      remindersApi.update(rem._id, {
        status: rem.status === 'Completed' ? 'Pending' : 'Completed',
      }),
    onSuccess: () => {
      invalidate();
      toast({ title: 'Reminder status updated', variant: 'success' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remindersApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast({ title: 'Reminder deleted', variant: 'success' });
      setDeleteTarget(null);
    },
  });

  const requestPushPermission = async () => {
    if (isNativePlatform()) {
      const perm = await requestNativeNotificationPermission();
      if (perm === 'granted') {
        setPushPerm('granted');
        syncNativeReminderNotifications(
          reminders,
          Boolean(user?.pushNotificationsEnabled ?? true)
        ).catch(() => undefined);
      }
      toast({
        title: perm === 'granted' ? 'Android notifications enabled' : `Permission: ${perm}`,
        variant: perm === 'granted' ? 'success' : 'info',
      });
      return;
    }

    if (!('Notification' in window)) {
      toast({ title: 'Browser notifications are not supported here', variant: 'error' });
      return;
    }
    const res = await subscribeWebPush(true);
    setPushPerm(window.Notification.permission);
    toast({
      title: res.ok
        ? 'Browser push notifications enabled'
        : res.reason === 'denied'
          ? 'Notification permission denied'
          : `Permission: ${window.Notification.permission}`,
      variant: res.ok ? 'success' : 'info',
    });
  };

  const pendingCount = reminders.filter((r) => r.status === 'Pending').length;
  const completedCount = reminders.filter((r) => r.status === 'Completed').length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reminders"
        description="Persisted in MongoDB and triggered by backend cron jobs for in-app & browser alerts."
        actions={
          <>
            {pushPerm !== 'granted' && (
              <Button variant="outline" size="sm" className="h-8 rounded-full text-xs" onClick={requestPushPermission}>
                <BellRing className="h-3.5 w-3.5" />
                Enable Alerts
              </Button>
            )}
            <Button
              size="sm"
              onClick={openCreate}
              className="h-8 rounded-full bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-3.5 text-xs font-semibold text-white shadow-md shadow-primary/25 hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              New Reminder
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <AuroraCard variant="purple" animate className="p-3 sm:p-4">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">Total</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{reminders.length}</p>
        </AuroraCard>
        <AuroraCard variant="orange" animate className="p-3 sm:p-4">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">Pending</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{pendingCount}</p>
        </AuroraCard>
        <AuroraCard variant="green" animate className="p-3 sm:p-4">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">Completed</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{completedCount}</p>
        </AuroraCard>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : reminders.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="No reminders scheduled"
          description="Set one-off or recurring reminders so you never miss a deep-work session or deadline."
          actionLabel="Create Reminder"
          onAction={openCreate}
        />
      ) : (
        <div className="space-y-2.5">
          {reminders.map((rem) => {
            const linkedTask =
              rem.relatedTaskId && typeof rem.relatedTaskId !== 'string'
                ? rem.relatedTaskId
                : null;
            return (
              <Card key={rem._id} className="rounded-[20px]">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={rem.status === 'Completed' ? 'success' : 'warning'}>
                        {rem.status}
                      </Badge>
                      {rem.recurrence !== 'None' && (
                        <Badge variant="outline">{rem.recurrence}</Badge>
                      )}
                      {linkedTask && (
                        <Badge variant="secondary">Task: {linkedTask.title}</Badge>
                      )}
                    </div>
                    <h3
                      className={`font-medium ${
                        rem.status === 'Completed' ? 'line-through text-muted-foreground' : ''
                      }`}
                    >
                      {rem.title}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {rem.date} at {rem.time}
                      {rem.description ? ` · ${rem.description}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => completeMutation.mutate(rem)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      {rem.status === 'Completed' ? 'Reopen' : 'Complete'}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => openEdit(rem)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeleteTarget(rem)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Reminder' : 'Create Reminder'}</DialogTitle>
            <DialogDescription>
              Reminders run on the backend scheduler even if the tab is closed.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="rem-title">Title *</Label>
              <Input
                id="rem-title"
                placeholder="e.g. Review daily Python notes"
                {...form.register('title')}
              />
              {form.formState.errors.title && (
                <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rem-desc">Description</Label>
              <Textarea id="rem-desc" {...form.register('description')} />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="rem-date">Date *</Label>
                <Input id="rem-date" type="date" {...form.register('date')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rem-time">Time *</Label>
                <Input id="rem-time" type="time" step={60} {...form.register('time')} />
              </div>
              <div className="space-y-1.5">
                <Label>Recurrence</Label>
                <Select
                  value={form.watch('recurrence')}
                  onValueChange={(v) =>
                    form.setValue('recurrence', v as ReminderFormValues['recurrence'])
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="None">None</SelectItem>
                    <SelectItem value="Daily">Daily</SelectItem>
                    <SelectItem value="Weekly">Weekly</SelectItem>
                    <SelectItem value="Monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Related Task (optional)</Label>
              <Select
                value={form.watch('relatedTaskId') || 'none'}
                onValueChange={(v) => form.setValue('relatedTaskId', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {tasks.map((t) => (
                    <SelectItem key={t._id} value={t._id}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saveMutation.isPending}
                className="rounded-xl bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-5 font-semibold text-white shadow-lg shadow-primary/25 hover:opacity-95"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Reminder'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete reminder?"
        description={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
