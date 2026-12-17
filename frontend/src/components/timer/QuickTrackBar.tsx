import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Play, Plus, Zap } from 'lucide-react';
import { categoriesApi } from '@/api/categories.api';
import { getApiErrorMessage } from '@/api/client';
import { sessionsApi } from '@/api/sessions.api';
import { tasksApi } from '@/api/tasks.api';
import { useTimer } from '@/context/TimerContext';
import { useToast } from '@/components/common/ToastProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Task } from '@/types';

type QuickMode = 'live' | 'past';

function getLocalDateIso(dt = new Date()): string {
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeTimeValue(val: string): string | undefined {
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.length >= 5 ? trimmed.slice(0, 5) : trimmed;
}

export function QuickTrackBar({
  tasks = [],
  compact = false,
  className,
}: {
  tasks?: Task[];
  compact?: boolean;
  className?: string;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { startTimer, isBusy } = useTimer();

  const [mode, setMode] = useState<QuickMode>('live');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(() => getLocalDateIso());
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('30');

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
    staleTime: 60000,
  });

  const activeCategories = useMemo(
    () => categories.filter((c) => c.status === 'Active'),
    [categories]
  );

  useEffect(() => {
    if (!categoryId && activeCategories.length > 0) {
      setCategoryId(activeCategories[0]._id);
    }
  }, [activeCategories, categoryId]);

  const computedMinutes = useMemo(() => {
    if (!startTime || !endTime) return null;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) return null;
    const diff = eh * 60 + em - (sh * 60 + sm);
    return diff > 0 ? diff : null;
  }, [startTime, endTime]);

  useEffect(() => {
    if (computedMinutes !== null) {
      setDurationMinutes(String(computedMinutes));
    }
  }, [computedMinutes]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['task'] });
    queryClient.invalidateQueries({ queryKey: ['sessions'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
    queryClient.invalidateQueries({ queryKey: ['goals'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const resolveOrCreateTask = async (cleanTitle: string, targetCategoryId: string): Promise<Task> => {
    const existing = tasks.find((t) => {
      if (t.status === 'Completed') return false;
      const tCatId = typeof t.categoryId === 'string' ? t.categoryId : t.categoryId._id;
      return t.title.trim().toLowerCase() === cleanTitle.toLowerCase() && tCatId === targetCategoryId;
    });
    if (existing) return existing;

    return tasksApi.create({
      title: cleanTitle,
      categoryId: targetCategoryId,
      scheduledDate: mode === 'past' ? date : getLocalDateIso(),
      priority: 'Medium',
    });
  };

  const quickStartMutation = useMutation({
    mutationFn: async () => {
      const cleanTitle = title.trim();
      if (!cleanTitle) throw new Error('Enter what you are working on');
      if (!categoryId) throw new Error('Select a category');

      const task = await resolveOrCreateTask(cleanTitle, categoryId);
      await startTimer(task._id);
      return task;
    },
    onSuccess: () => {
      setTitle('');
      invalidateAll();
    },
    onError: (err) => {
      toast({
        title: 'Could not start activity',
        description: err instanceof Error ? err.message : getApiErrorMessage(err),
        variant: 'error',
      });
    },
  });

  const quickLogMutation = useMutation({
    mutationFn: async () => {
      const cleanTitle = title.trim();
      if (!cleanTitle) throw new Error('Enter what you worked on');
      if (!categoryId) throw new Error('Select a category');

      const normStart = normalizeTimeValue(startTime);
      const normEnd = normalizeTimeValue(endTime);
      const mins = Number(durationMinutes);

      if (!(normStart && normEnd) && (!mins || mins <= 0)) {
        throw new Error('Enter Start & End time, or a duration in minutes');
      }

      const task = await resolveOrCreateTask(cleanTitle, categoryId);
      await sessionsApi.addManualTime(task._id, {
        date,
        startTime: normStart,
        endTime: normEnd,
        durationMinutes: mins > 0 ? mins : undefined,
        notes: '',
      });
    },
    onSuccess: () => {
      setTitle('');
      setStartTime('');
      setEndTime('');
      setDurationMinutes('30');
      invalidateAll();
      toast({ title: 'Activity logged', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Could not log activity',
        description: err instanceof Error ? err.message : getApiErrorMessage(err),
        variant: 'error',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'live') {
      quickStartMutation.mutate();
    } else {
      quickLogMutation.mutate();
    }
  };

  const submitting = quickStartMutation.isPending || quickLogMutation.isPending || isBusy;

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        'glow-card rounded-[22px] border border-border/70 bg-card/85 p-3.5 shadow-sm backdrop-blur-md dark:bg-[#101014]',
        className
      )}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Zap className="h-3.5 w-3.5" />
            </span>
            <span className="font-semibold text-foreground">Quick Track</span>
            {!compact && (
              <span className="hidden sm:inline text-muted-foreground">
                · Track anything immediately without creating a task first
              </span>
            )}
          </div>

          <div className="inline-flex w-full sm:w-auto rounded-full border border-border/70 bg-muted/40 p-0.5 text-[11px] dark:border-white/[0.08] dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setMode('live')}
              className={cn(
                'inline-flex flex-1 sm:flex-initial items-center justify-center gap-1 rounded-full px-2.5 py-1 font-medium transition-all',
                mode === 'live'
                  ? 'bg-foreground text-background dark:bg-white dark:text-[#111217]'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Play className="h-3 w-3" />
              Live Timer
            </button>
            <button
              type="button"
              onClick={() => setMode('past')}
              className={cn(
                'inline-flex flex-1 sm:flex-initial items-center justify-center gap-1 rounded-full px-2.5 py-1 font-medium transition-all',
                mode === 'past'
                  ? 'bg-foreground text-background dark:bg-white dark:text-[#111217]'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <History className="h-3 w-3" />
              Log Past
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              mode === 'live'
                ? 'What are you working on right now?'
                : 'What did you work on?'
            }
            className="no-datalist-arrow col-span-2 h-9 min-w-0 sm:flex-1 sm:basis-60 rounded-xl"
            list="quick-track-suggestions"
          />
          <datalist id="quick-track-suggestions">
            {tasks
              .filter((t) => t.status !== 'Completed')
              .slice(0, 10)
              .map((t) => (
                <option key={t._id} value={t.title} />
              ))}
          </datalist>

          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="col-span-2 h-9 w-full sm:w-[165px] rounded-xl">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {activeCategories.map((c) => (
                <SelectItem key={c._id} value={c._id}>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    {c.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {mode === 'past' && (
            <>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="col-span-2 h-9 w-full sm:w-[145px] rounded-xl"
                title="Date"
              />
              <Input
                type="time"
                step={60}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-9 w-full sm:w-[125px] rounded-xl"
                title="Start time"
              />
              <Input
                type="time"
                step={60}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-9 w-full sm:w-[125px] rounded-xl"
                title="End time"
              />
              <Input
                type="number"
                min={1}
                max={1440}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="col-span-2 h-9 w-full sm:w-[88px] rounded-xl"
                placeholder="Mins"
                title="Duration in minutes"
              />
            </>
          )}

          <Button
            type="submit"
            disabled={submitting || activeCategories.length === 0}
            className="col-span-2 h-9 w-full sm:w-auto rounded-xl px-4"
          >
            {mode === 'live' ? (
              <>
                <Play className="h-3.5 w-3.5" />
                {submitting ? 'Starting...' : 'Start'}
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                {submitting ? 'Saving...' : 'Log Time'}
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
