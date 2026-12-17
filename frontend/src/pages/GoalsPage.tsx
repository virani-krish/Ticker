import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Award, CheckCircle2, Edit2, Plus, RotateCcw, Target, Trash2, Trophy } from 'lucide-react';
import { categoriesApi } from '@/api/categories.api';
import { goalsApi } from '@/api/goals.api';
import { tasksApi } from '@/api/tasks.api';
import { getApiErrorMessage } from '@/api/client';
import { Category, Goal } from '@/types';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastProvider';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { getLocalDateIso } from '@/lib/utils';

const goalSchema = z.object({
  title: z.string().trim().min(1, 'Goal title is required').max(160),
  description: z.string().trim().max(1000).optional(),
  goalType: z.enum(['Daily', 'Weekly']),
  trackingMode: z.enum(['todo', 'task']),
  categoryId: z.string().optional(),
  relatedTaskId: z.string().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

type GoalFormValues = z.infer<typeof goalSchema>;

function getTodayAndWeekDates() {
  const now = new Date();
  const today = getLocalDateIso(now);
  const day = now.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return {
    today,
    weekStart: getLocalDateIso(mon),
    weekEnd: getLocalDateIso(sun),
  };
}

export function GoalsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: goalsApi.list,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
  });

  const dates = useMemo(() => getTodayAndWeekDates(), []);

  const form = useForm<GoalFormValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      title: '',
      description: '',
      goalType: 'Daily',
      trackingMode: 'todo',
      categoryId: 'all',
      relatedTaskId: 'none',
      startDate: dates.today,
      endDate: dates.today,
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      title: '',
      description: '',
      goalType: 'Daily',
      trackingMode: 'todo',
      categoryId: 'all',
      relatedTaskId: 'none',
      startDate: dates.today,
      endDate: dates.today,
    });
    setModalOpen(true);
  };

  const openEdit = (goal: Goal) => {
    setEditing(goal);
    const catId = goal.categoryId
      ? typeof goal.categoryId === 'string'
        ? goal.categoryId
        : goal.categoryId._id
      : 'all';
    const taskId = goal.relatedTaskId
      ? typeof goal.relatedTaskId === 'string'
        ? goal.relatedTaskId
        : goal.relatedTaskId._id
      : 'none';

    form.reset({
      title: goal.title,
      description: goal.description || '',
      goalType: goal.goalType,
      trackingMode: goal.trackingMode === 'task' ? 'task' : 'todo',
      categoryId: catId,
      relatedTaskId: taskId,
      startDate: goal.startDate,
      endDate: goal.endDate,
    });
    setModalOpen(true);
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['goals'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveMutation = useMutation({
    mutationFn: (vals: GoalFormValues) => {
      const payload = {
        title: vals.title,
        description: vals.description,
        goalType: vals.goalType,
        trackingMode: vals.trackingMode,
        categoryId: vals.categoryId && vals.categoryId !== 'all' ? vals.categoryId : null,
        relatedTaskId:
          vals.trackingMode === 'task' && vals.relatedTaskId && vals.relatedTaskId !== 'none'
            ? vals.relatedTaskId
            : null,
        targetDuration: 0,
        startDate: vals.startDate,
        endDate: vals.endDate,
      };
      return editing ? goalsApi.update(editing._id, payload) : goalsApi.create(payload);
    },
    onSuccess: () => {
      invalidate();
      toast({ title: editing ? 'Goal updated' : 'Goal created', variant: 'success' });
      setModalOpen(false);
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const toggleTodoMutation = useMutation({
    mutationFn: (goal: Goal) =>
      goalsApi.update(goal._id, {
        status: goal.status === 'Achieved' ? 'Active' : 'Achieved',
      }),
    onSuccess: (_data, goal) => {
      invalidate();
      toast({
        title: goal.status === 'Achieved' ? 'Goal reopened' : 'Goal marked complete!',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => goalsApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast({ title: 'Goal deleted', variant: 'success' });
      setDeleteTarget(null);
    },
  });

  const goals = data?.goals ?? [];
  const stats = data?.stats ?? { total: 0, achieved: 0, active: 0, missed: 0, achievementRate: 0 };

  const activeGoals = goals.filter((g) => g.status === 'Active');
  const historyGoals = goals.filter((g) => g.status !== 'Active');

  const renderGoalCard = (goal: Goal) => {
    const pct = goal.progress?.completionPercentage ?? 0;
    const cat =
      goal.categoryId && typeof goal.categoryId !== 'string'
        ? (goal.categoryId as Category)
        : null;
    const achieved = goal.status === 'Achieved' || goal.progress?.achieved;

    return (
      <AuroraCard
        key={goal._id}
        variant={
          achieved
            ? 'green'
            : goal.status === 'Missed'
              ? 'orange'
              : cat
                ? 'custom'
                : 'blue'
        }
        accentColor={cat?.color}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{goal.goalType}</Badge>
                {cat && (
                  <span
                    className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                    style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                  >
                    {cat.name}
                  </span>
                )}
                <Badge
                  variant={
                    achieved ? 'success' : goal.status === 'Missed' ? 'destructive' : 'secondary'
                  }
                >
                  {achieved ? 'Achieved' : goal.status}
                </Badge>
              </div>
              <CardTitle className="text-base">{goal.title}</CardTitle>
              <CardDescription className="text-xs">
                {goal.startDate} → {goal.endDate}
                {goal.description ? ` · ${goal.description}` : ''}
              </CardDescription>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => openEdit(goal)}
              >
                <Edit2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => setDeleteTarget(goal)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Progress</span>
            <span>{pct}%</span>
          </div>
          <Progress value={pct} indicatorColor={cat?.color} />
          {goal.trackingMode === 'task' ? (
            <p className="pt-1 text-xs text-muted-foreground">
              Milestone: {achieved ? 'Linked task completed' : 'Waiting for linked task completion'}
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-xs text-muted-foreground">
                Independent To-Do · {achieved ? 'Marked complete' : 'Click when done'}
              </p>
              <Button
                type="button"
                size="sm"
                variant={achieved ? 'outline' : 'default'}
                disabled={toggleTodoMutation.isPending}
                onClick={() => toggleTodoMutation.mutate(goal)}
                className={
                  achieved
                    ? 'h-8 rounded-full px-3 text-xs'
                    : 'h-8 rounded-full bg-emerald-500/90 px-3 text-xs font-semibold text-[#062413] hover:bg-emerald-400'
                }
              >
                {achieved ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reopen
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Complete
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </AuroraCard>
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Daily & Weekly Goals"
        description="Automatically track time-based or milestone goals against real recorded sessions."
        actions={
          <Button
            size="sm"
            onClick={openCreate}
            className="h-8 rounded-full bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-3.5 text-xs font-semibold text-white shadow-md shadow-primary/25 hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            New Goal
          </Button>
        }
      />

      {/* Achievement Stats */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <AuroraCard variant="purple" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Total Goals</span>
            <Target className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#d0b3ff]" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{stats.total}</p>
        </AuroraCard>
        <AuroraCard variant="green" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Achieved</span>
            <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#86efac]" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{stats.achieved}</p>
        </AuroraCard>
        <AuroraCard variant="blue" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Active</span>
            <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#70d6ff]" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{stats.active}</p>
        </AuroraCard>
        <AuroraCard variant="orange" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Rate</span>
            <Award className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#f7dc6f]" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
            {stats.achievementRate}%
          </p>
          <Progress value={stats.achievementRate} indicatorColor="#f7dc6f" className="mt-2 h-1.5" />
        </AuroraCard>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<Target className="h-5 w-5" />}
          title="No goals set yet"
          description="Create a Daily or Weekly goal—e.g. Study AI for 2 hours or Spend 8 hours on Development."
          actionLabel="Create Goal"
          onAction={openCreate}
        />
      ) : (
        <>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Active Goals ({activeGoals.length})
            </h3>
            {activeGoals.length === 0 ? (
              <p className="text-xs text-muted-foreground">No active goals right now.</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">{activeGoals.map(renderGoalCard)}</div>
            )}
          </div>

          {historyGoals.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Goal History ({historyGoals.length})
              </h3>
              <div className="grid gap-4 md:grid-cols-2">{historyGoals.map(renderGoalCard)}</div>
            </div>
          )}
        </>
      )}

      {/* Goal Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Goal' : 'Create Goal'}</DialogTitle>
            <DialogDescription>
              Create an independent To-Do goal to mark complete yourself, or link it to a task milestone.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="goal-title">Goal Title *</Label>
              <Input
                id="goal-title"
                placeholder="e.g. Complete 10 hours of AI learning"
                {...form.register('title')}
              />
              {form.formState.errors.title && (
                <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-desc">Description</Label>
              <Textarea
                id="goal-desc"
                rows={2}
                placeholder="Optional notes, milestones, or success criteria..."
                {...form.register('description')}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Goal Type</Label>
                <Select
                  value={form.watch('goalType')}
                  onValueChange={(v) => {
                    const gt = v as 'Daily' | 'Weekly';
                    form.setValue('goalType', gt);
                    if (!editing) {
                      if (gt === 'Daily') {
                        form.setValue('startDate', dates.today);
                        form.setValue('endDate', dates.today);
                      } else {
                        form.setValue('startDate', dates.weekStart);
                        form.setValue('endDate', dates.weekEnd);
                      }
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Daily">Daily</SelectItem>
                    <SelectItem value="Weekly">Weekly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Goal Mode</Label>
                <Select
                  value={form.watch('trackingMode')}
                  onValueChange={(v) =>
                    form.setValue('trackingMode', v as 'todo' | 'task')
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">Independent To-Do (Manual Complete)</SelectItem>
                    <SelectItem value="task">Linked Task Milestone</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {form.watch('trackingMode') === 'todo' ? (
              <div className="space-y-1.5">
                <Label>Category Label (optional)</Label>
                <Select
                  value={form.watch('categoryId') || 'all'}
                  onValueChange={(v) => form.setValue('categoryId', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">No Category</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c._id} value={c._id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Linked Task *</Label>
                <Select
                  value={form.watch('relatedTaskId') || 'none'}
                  onValueChange={(v) => form.setValue('relatedTaskId', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose task" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select a task...</SelectItem>
                    {tasks.map((t) => (
                      <SelectItem key={t._id} value={t._id}>
                        {t.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="goal-start">Start Date</Label>
                <Input id="goal-start" type="date" {...form.register('startDate')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-end">End Date</Label>
                <Input id="goal-end" type="date" {...form.register('endDate')} />
              </div>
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
                {saveMutation.isPending ? 'Saving...' : 'Save Goal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete goal?"
        description={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
