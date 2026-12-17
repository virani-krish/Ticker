import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Edit2,
  Kanban,
  Layers,
  List,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { categoriesApi } from '@/api/categories.api';
import { getApiErrorMessage } from '@/api/client';
import { tasksApi } from '@/api/tasks.api';
import { useTimer } from '@/context/TimerContext';
import { Category, Task, TaskStatus } from '@/types';
import { CategoryIcon } from '@/components/common/CategoryIcon';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { useToast } from '@/components/common/ToastProvider';
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal';
import { TaskFormModal, TaskFormValues } from '@/components/tasks/TaskFormModal';
import { ManualTimeModal } from '@/components/timer/ManualTimeModal';
import { QuickTrackBar } from '@/components/timer/QuickTrackBar';
import { TaskTimerControls } from '@/components/timer/TaskTimerControls';
import { CalendarPage } from '@/pages/CalendarPage';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatHumanDuration } from '@/lib/utils';

const KANBAN_COLUMNS: { status: TaskStatus; dotColor: string }[] = [
  { status: 'Pending', dotColor: '#f7dc6f' },
  { status: 'In Progress', dotColor: '#d0b3ff' },
  { status: 'Paused', dotColor: '#70d6ff' },
  { status: 'Completed', dotColor: '#86efac' },
];

const BENTO_CARD_CLASS =
  'glow-card relative overflow-hidden rounded-[22px] border border-border/70 bg-card/90 shadow-sm dark:bg-[#101014]';

export function TasksPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { activeTaskId, elapsedSeconds } = useTimer();

  const [view, setView] = useState<'list' | 'kanban' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('createdAt');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [manualTaskId, setManualTaskId] = useState<string | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks', search, categoryFilter, statusFilter, priorityFilter, dateFilter, sortBy],
    queryFn: () =>
      tasksApi.list({
        search: search || undefined,
        categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        priority: priorityFilter !== 'all' ? priorityFilter : undefined,
        date: dateFilter || undefined,
        sortBy,
        sortOrder: sortBy === 'title' ? 'asc' : 'desc',
      }),
  });

  const invalidateTasks = () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['task'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const saveMutation = useMutation({
    mutationFn: (values: TaskFormValues) => {
      const payload = {
        ...values,
        scheduledDate: values.scheduledDate || null,
        scheduledStartTime: values.scheduledStartTime || null,
        scheduledEndTime: values.scheduledEndTime || null,
        dueDate: values.dueDate || null,
      };
      return editingTask
        ? tasksApi.update(editingTask._id, payload)
        : tasksApi.create(payload);
    },
    onSuccess: () => {
      invalidateTasks();
      toast({ title: editingTask ? 'Task updated' : 'Task created', variant: 'success' });
      setFormOpen(false);
      setEditingTask(null);
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const quickStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      tasksApi.update(id, { status }),
    onSuccess: () => {
      invalidateTasks();
      toast({ title: 'Task status updated', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Status update failed',
        description: getApiErrorMessage(err),
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: () => {
      invalidateTasks();
      toast({ title: 'Task deleted', variant: 'success' });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const tasksByStatus = useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      Pending: [],
      'In Progress': [],
      Paused: [],
      Completed: [],
    };
    tasks.forEach((t) => {
      grouped[t.status]?.push(t);
    });
    return grouped;
  }, [tasks]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
    const open = total - completed;
    const highPriority = tasks.filter(
      (t) => t.priority === 'High' && t.status !== 'Completed'
    ).length;
    const totalSeconds = tasks.reduce(
      (acc, t) => acc + (t.actualTimeSpent || 0) + (t._id === activeTaskId ? elapsedSeconds : 0),
      0
    );
    const totalSessions = tasks.reduce(
      (acc, t) => acc + (t.sessionCount ?? 0) + (t._id === activeTaskId ? 1 : 0),
      0
    );
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      total,
      completed,
      inProgress,
      open,
      highPriority,
      totalSeconds,
      totalSessions,
      completionPct,
    };
  }, [tasks, activeTaskId, elapsedSeconds]);

  const hasActiveFilters =
    Boolean(search) ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    Boolean(dateFilter);

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setDateFilter('');
  };

  const getCategoryObj = (t: Task): Category | null =>
    typeof t.categoryId === 'string' ? null : (t.categoryId as Category);

  const priorityPillClass = (p: Task['priority']) =>
    p === 'High'
      ? 'bg-[#f7dc6f] text-[#111217]'
      : p === 'Medium'
        ? 'bg-[#86efac] text-[#0b2b18]'
        : 'bg-[#d0b3ff] text-[#111217]';

  const statusPillClass = (s: TaskStatus) =>
    s === 'Completed'
      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
      : s === 'In Progress'
        ? 'border-[#d0b3ff]/40 bg-[#d0b3ff]/15 text-[#d0b3ff]'
        : s === 'Paused'
          ? 'border-[#70d6ff]/30 bg-[#70d6ff]/15 text-[#70d6ff]'
          : 'border-border/70 bg-muted/50 text-muted-foreground';

  return (
    <div className="space-y-4">
      {/* Modern Header Strip */}
      <div className={cn(BENTO_CARD_CLASS, 'px-4 py-3 sm:px-5 sm:py-3.5')}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-[#d0b3ff]/10 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Tasks</h2>
            <p className="text-xs text-muted-foreground">
              Manage, prioritize, and track your activities across views.
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            {/* White-Pill Segmented View Switcher */}
            <div className="inline-flex w-full sm:w-auto items-center rounded-full border border-border/70 bg-muted/40 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
              {(
                [
                  { id: 'list', label: 'List', icon: List },
                  { id: 'kanban', label: 'Kanban', icon: Kanban },
                  { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = view === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setView(tab.id)}
                    className={cn(
                      'inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all',
                      active
                        ? 'bg-foreground text-background shadow-sm dark:bg-white dark:text-[#111217] font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Button
              size="sm"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
              className="h-9 sm:h-8 w-full sm:w-auto rounded-full bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-3.5 text-xs font-semibold text-white shadow-md shadow-primary/25 hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              New Task
            </Button>
          </div>
        </div>
      </div>

      {/* Bento Task KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <AuroraCard variant="purple" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Total Tasks</span>
            <Layers className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#d0b3ff]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{stats.total}</p>
            <span className="inline-flex items-center rounded-full bg-[#d0b3ff]/15 px-2 py-0.5 text-[10px] font-semibold text-[#d0b3ff] tabular-nums">
              {stats.inProgress} active
            </span>
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground">Across current filters</p>
        </AuroraCard>

        <AuroraCard variant="green" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Completed</span>
            <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#86efac]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{stats.completed}</p>
            <span className="inline-flex items-center rounded-full bg-[#86efac] px-2 py-0.5 text-[10px] font-bold text-[#0b2b18] tabular-nums">
              {stats.completionPct}%
            </span>
          </div>
          <Progress value={stats.completionPct} indicatorColor="#86efac" className="mt-2 h-1.5" />
        </AuroraCard>

        <AuroraCard variant="orange" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Open & Paused</span>
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#f7dc6f]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{stats.open}</p>
            <span className="inline-flex items-center rounded-full bg-[#f7dc6f]/15 px-2 py-0.5 text-[10px] font-semibold text-[#f7dc6f] tabular-nums">
              {stats.highPriority} high
            </span>
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground">Ready to resume</p>
        </AuroraCard>

        <AuroraCard variant="blue" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Time Tracked</span>
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#70d6ff]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
              {formatHumanDuration(stats.totalSeconds)}
            </p>
            <span className="text-[10px] sm:text-[11px] text-muted-foreground tabular-nums">
              {stats.totalSessions} sess.
            </span>
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground">
            {activeTaskId ? 'Includes live timer' : 'Total across tasks'}
          </p>
        </AuroraCard>
      </div>

      {/* Quick Track Bar */}
      <QuickTrackBar tasks={tasks} compact />

      {/* Modern Filters Toolbar */}
      <div className={cn(BENTO_CARD_CLASS, 'p-3')}>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
          <div className="relative col-span-2 min-w-0 sm:flex-1 sm:basis-60">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              className="h-9 rounded-xl border-border/60 bg-background/50 pl-9 dark:border-white/[0.07] dark:bg-white/[0.03]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 w-full rounded-xl border-border/60 bg-background/50 sm:w-[155px] dark:border-white/[0.07] dark:bg-white/[0.03]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c._id} value={c._id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-full rounded-xl border-border/60 bg-background/50 sm:w-[140px] dark:border-white/[0.07] dark:bg-white/[0.03]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {KANBAN_COLUMNS.map((col) => (
                <SelectItem key={col.status} value={col.status}>
                  {col.status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-9 w-full rounded-xl border-border/60 bg-background/50 sm:w-[140px] dark:border-white/[0.07] dark:bg-white/[0.03]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="High">High</SelectItem>
              <SelectItem value="Medium">Medium</SelectItem>
              <SelectItem value="Low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Input
            type="date"
            className="h-9 w-full rounded-xl border-border/60 bg-background/50 sm:w-[155px] dark:border-white/[0.07] dark:bg-white/[0.03]"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            title="Filter by scheduled date"
          />

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="h-9 w-full rounded-xl border-border/60 bg-background/50 sm:w-[120px] dark:border-white/[0.07] dark:bg-white/[0.03]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Newest</SelectItem>
              <SelectItem value="scheduledDate">Scheduled</SelectItem>
              <SelectItem value="actualTimeSpent">Tracked</SelectItem>
              <SelectItem value="title">Title</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="h-9 rounded-xl px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {view === 'calendar' ? (
        <div className={cn(BENTO_CARD_CLASS, 'p-4')}>
          <CalendarPage embedded />
        </div>
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-[22px]" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className={cn(BENTO_CARD_CLASS, 'p-4')}>
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5" />}
            title="No tasks match your filters"
            description="Create a new task, use Quick Track above, or adjust your filters."
            actionLabel="Create Task"
            onAction={() => {
              setEditingTask(null);
              setFormOpen(true);
            }}
          />
        </div>
      ) : view === 'list' ? (
        <div className="space-y-3">
          {tasks.map((task) => {
            const cat = getCategoryObj(task);
            const liveSeconds =
              (task.actualTimeSpent || 0) + (task._id === activeTaskId ? elapsedSeconds : 0);
            const isRunningHere = task._id === activeTaskId;
            const estSeconds = (task.estimatedDuration || 0) * 60;
            const estPct =
              estSeconds > 0 ? Math.min(100, Math.round((liveSeconds / estSeconds) * 100)) : null;

            return (
              <div
                key={task._id}
                onClick={() => setDetailTaskId(task._id)}
                className={cn(
                  BENTO_CARD_CLASS,
                  'group cursor-pointer p-3.5 sm:p-4 transition-all duration-200 hover:border-[#d0b3ff]/40',
                  isRunningHere && 'border-[#d0b3ff]/50 ring-1 ring-[#d0b3ff]/25'
                )}
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left: Category Icon Tile + Info */}
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/[0.06] shadow-inner"
                      style={{
                        backgroundColor: cat ? `${cat.color}20` : 'rgba(208,179,255,0.14)',
                        color: cat?.color ?? '#d0b3ff',
                      }}
                    >
                      <CategoryIcon name={cat?.icon || 'folder'} className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {cat && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                          >
                            {cat.name}
                          </span>
                        )}
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-bold leading-none',
                            priorityPillClass(task.priority)
                          )}
                        >
                          {task.priority}
                        </span>
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[10px] font-medium leading-none',
                            statusPillClass(task.status)
                          )}
                        >
                          {task.status}
                        </span>
                      </div>

                      <h3
                        className={cn(
                          'line-clamp-2 sm:truncate text-sm sm:text-base font-semibold tracking-tight',
                          task.status === 'Completed' && 'line-through text-muted-foreground'
                        )}
                      >
                        {task.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-[#d0b3ff]" />
                          <span className="font-medium text-foreground/90">
                            {formatHumanDuration(liveSeconds)}
                          </span>
                          <span>
                            ({(task.sessionCount ?? 0) + (isRunningHere ? 1 : 0)} sessions)
                          </span>
                        </span>

                        {task.scheduledDate && (
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <CalendarIcon className="h-3.5 w-3.5 text-[#f7dc6f]" />
                            {task.scheduledDate}
                            {task.scheduledStartTime ? ` · ${task.scheduledStartTime}` : ''}
                          </span>
                        )}

                        {estPct !== null && (
                          <div className="inline-flex items-center gap-2">
                            <Progress
                              value={estPct}
                              indicatorColor={cat?.color || '#d0b3ff'}
                              className="h-1.5 w-20"
                            />
                            <span className="text-[11px] tabular-nums">
                              {estPct}% of {task.estimatedDuration}m
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div
                    className="flex flex-wrap items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <TaskTimerControls task={task} compact />
                    {task.status !== 'Completed' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-xl border-border/70 bg-background/50 text-xs dark:border-white/[0.08] dark:bg-white/[0.03]"
                        onClick={() =>
                          quickStatusMutation.mutate({ id: task._id, status: 'Completed' })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        Complete
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 rounded-xl text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setManualTaskId(task._id)}
                    >
                      + Manual
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setEditingTask(task);
                        setFormOpen(true);
                      }}
                      title="Edit task"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleteTarget(task)}
                      title="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Modern Bento Kanban Board */
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_COLUMNS.map(({ status: column, dotColor }) => (
            <div key={column} className={cn(BENTO_CARD_CLASS, 'flex flex-col p-3.5')}>
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: dotColor, boxShadow: `0 0 10px ${dotColor}80` }}
                    />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {column}
                    </span>
                  </div>
                  <span className="rounded-full border border-border/70 bg-muted/40 px-2 py-0.5 text-[11px] font-semibold tabular-nums dark:border-white/[0.08] dark:bg-white/[0.04]">
                    {tasksByStatus[column].length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {tasksByStatus[column].length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-2xl border border-dashed border-border/60 text-xs text-muted-foreground/70 dark:border-white/[0.07]">
                      No {column.toLowerCase()} tasks
                    </div>
                  ) : (
                    tasksByStatus[column].map((task) => {
                      const cat = getCategoryObj(task);
                      const liveSeconds =
                        (task.actualTimeSpent || 0) +
                        (task._id === activeTaskId ? elapsedSeconds : 0);

                      return (
                        <div
                          key={task._id}
                          onClick={() => setDetailTaskId(task._id)}
                          className="glow-box cursor-pointer space-y-2.5 rounded-2xl border border-border/60 bg-muted/35 p-3 dark:bg-white/[0.03]"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            {cat && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                              >
                                {cat.name}
                              </span>
                            )}
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-bold leading-none',
                                priorityPillClass(task.priority)
                              )}
                            >
                              {task.priority}
                            </span>
                          </div>

                          <p
                            className={cn(
                              'text-sm font-semibold leading-snug',
                              task.status === 'Completed' && 'line-through text-muted-foreground'
                            )}
                          >
                            {task.title}
                          </p>

                          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-[#d0b3ff]" />
                              {formatHumanDuration(liveSeconds)}
                            </span>
                            {task.scheduledDate && <span>{task.scheduledDate}</span>}
                          </div>

                          {task.status !== 'Completed' && (
                            <div
                              className="pt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <TaskTimerControls task={task} compact />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
          ))}
        </div>
      )}

      <TaskFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        categories={categories}
        editingTask={editingTask}
        isSubmitting={saveMutation.isPending}
        onSubmit={(vals) => saveMutation.mutate(vals)}
      />

      <TaskDetailModal
        taskId={detailTaskId}
        onClose={() => setDetailTaskId(null)}
        onEdit={(t) => {
          setEditingTask(t);
          setFormOpen(true);
        }}
        onDelete={(t) => setDeleteTarget(t)}
        timerActions={(t) => <TaskTimerControls task={t} />}
        onAddManualTime={(t) => setManualTaskId(t._id)}
      />

      <ManualTimeModal
        open={Boolean(manualTaskId)}
        onOpenChange={(open) => !open && setManualTaskId(null)}
        tasks={tasks}
        defaultTaskId={manualTaskId || undefined}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete task?"
        description={`This will permanently delete "${deleteTarget?.title}" and all of its recorded time sessions.`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
