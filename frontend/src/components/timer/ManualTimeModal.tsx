import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sessionsApi } from '@/api/sessions.api';
import { getApiErrorMessage } from '@/api/client';
import { useToast } from '@/components/common/ToastProvider';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import { Task, TimeSession } from '@/types';

const manualSchema = z
  .object({
    taskId: z.string().min(1, 'Select a task'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date is required'),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    durationMinutes: z.coerce.number().min(0).max(1440).optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine(
    (v) => (Boolean(v.startTime) && Boolean(v.endTime)) || (v.durationMinutes ?? 0) > 0,
    { message: 'Enter both Start & End time, or a Duration in minutes' }
  );

type ManualFormValues = z.infer<typeof manualSchema>;

interface ManualTimeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  defaultTaskId?: string;
  editingSession?: TimeSession | null;
}

function getLocalDateIso(dt = new Date()): string {
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeTimeValue(val?: string): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.length >= 5 ? trimmed.slice(0, 5) : trimmed;
}

export function ManualTimeModal({
  open,
  onOpenChange,
  tasks,
  defaultTaskId,
  editingSession,
}: ManualTimeModalProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const today = getLocalDateIso();

  const form = useForm<ManualFormValues>({
    resolver: zodResolver(manualSchema),
    defaultValues: {
      taskId: defaultTaskId || tasks[0]?._id || '',
      date: today,
      startTime: '',
      endTime: '',
      durationMinutes: 30,
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingSession) {
      const start = new Date(editingSession.startTime);
      const end = editingSession.endTime ? new Date(editingSession.endTime) : null;
      const tId =
        typeof editingSession.taskId === 'string'
          ? editingSession.taskId
          : editingSession.taskId._id;

      form.reset({
        taskId: tId,
        date: getLocalDateIso(start),
        startTime: start.toTimeString().slice(0, 5),
        endTime: end ? end.toTimeString().slice(0, 5) : '',
        durationMinutes: Math.round(editingSession.duration / 60),
        notes: editingSession.notes || '',
      });
    } else {
      form.reset({
        taskId: defaultTaskId || tasks[0]?._id || '',
        date: today,
        startTime: '',
        endTime: '',
        durationMinutes: 30,
        notes: '',
      });
    }
  }, [open, defaultTaskId, editingSession, tasks]);

  const startTimeWatch = form.watch('startTime');
  const endTimeWatch = form.watch('endTime');

  const computedMinutes = useMemo(() => {
    if (!startTimeWatch || !endTimeWatch) return null;
    const [sh, sm] = startTimeWatch.split(':').map(Number);
    const [eh, em] = endTimeWatch.split(':').map(Number);
    const diff = eh * 60 + em - (sh * 60 + sm);
    return diff > 0 ? diff : null;
  }, [startTimeWatch, endTimeWatch]);

  useEffect(() => {
    if (computedMinutes !== null) {
      form.setValue('durationMinutes', computedMinutes);
    }
  }, [computedMinutes]);

  const mutation = useMutation({
    mutationFn: async (vals: ManualFormValues): Promise<TimeSession> => {
      const payload = {
        date: vals.date,
        startTime: normalizeTimeValue(vals.startTime),
        endTime: normalizeTimeValue(vals.endTime),
        durationMinutes: vals.durationMinutes,
        notes: vals.notes || '',
      };
      if (editingSession) {
        return sessionsApi.updateManualSession(editingSession._id, payload);
      }
      const res = await sessionsApi.addManualTime(vals.taskId, payload);
      return res.session;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task'] });
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({
        title: editingSession ? 'Manual entry updated' : 'Manual time added',
        variant: 'success',
      });
      onOpenChange(false);
    },
    onError: (err) => {
      toast({ title: 'Failed to save entry', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>
            {editingSession ? 'Edit Manual Time Entry' : 'Add Manual Time Entry'}
          </DialogTitle>
          <DialogDescription>
            Enter Start & End times (duration auto-calculates) or enter duration directly in minutes.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          {!editingSession && (
            <div className="space-y-1.5">
              <Label>Task *</Label>
              <Select
                value={form.watch('taskId')}
                onValueChange={(v) => form.setValue('taskId', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose task" />
                </SelectTrigger>
                <SelectContent>
                  {tasks.map((t) => (
                    <SelectItem key={t._id} value={t._id}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.taskId && (
                <p className="text-xs text-destructive">{form.formState.errors.taskId.message}</p>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="manual-date">Date *</Label>
              <Input id="manual-date" type="date" {...form.register('date')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-start">Start Time</Label>
              <Input id="manual-start" type="time" step={60} {...form.register('startTime')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-end">End Time</Label>
              <Input id="manual-end" type="time" step={60} {...form.register('endTime')} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="manual-duration">
              Duration (minutes) {computedMinutes ? `· Auto-calculated (${computedMinutes}m)` : ''}
            </Label>
            <Input
              id="manual-duration"
              type="number"
              min={1}
              max={1440}
              {...form.register('durationMinutes')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="manual-notes">Notes / Description</Label>
            <Textarea
              id="manual-notes"
              placeholder="What did you work on?"
              {...form.register('notes')}
            />
          </div>

          {form.formState.errors.root && (
            <p className="text-xs text-destructive">{form.formState.errors.root.message}</p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-xl bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-5 font-semibold text-white shadow-lg shadow-primary/25 hover:opacity-95"
            >
              {mutation.isPending ? 'Saving...' : 'Save Entry'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
