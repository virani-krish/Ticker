import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, History, Plus, Trash2 } from 'lucide-react';
import { categoriesApi } from '@/api/categories.api';
import { sessionsApi } from '@/api/sessions.api';
import { tasksApi } from '@/api/tasks.api';
import { getApiErrorMessage } from '@/api/client';
import { Category, Task, TimeSession } from '@/types';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastProvider';
import { ManualTimeModal } from '@/components/timer/ManualTimeModal';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { formatHumanDuration } from '@/lib/utils';

export function ActivityHistoryPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [taskId, setTaskId] = useState('all');
  const [sessionType, setSessionType] = useState('all');

  const [manualOpen, setManualOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<TimeSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimeSession | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
  });

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['sessions', 'history', startDate, endDate, categoryId, taskId, sessionType],
    queryFn: () =>
      sessionsApi.listHistory({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        categoryId: categoryId !== 'all' ? categoryId : undefined,
        taskId: taskId !== 'all' ? taskId : undefined,
        sessionType:
          sessionType === 'automatic' || sessionType === 'manual' ? sessionType : undefined,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => sessionsApi.deleteManualSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      toast({ title: 'Manual entry deleted', variant: 'success' });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const totalSeconds = sessions.reduce((acc, s) => acc + s.duration, 0);
  const manualCount = sessions.filter((s) => s.sessionType === 'manual').length;
  const autoCount = sessions.length - manualCount;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Activity History"
        description="Complete audit log of automatic and manual time sessions."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditingSession(null);
              setManualOpen(true);
            }}
            disabled={tasks.length === 0}
            className="h-8 rounded-full bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-3.5 text-xs font-semibold text-white shadow-md shadow-primary/25 hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Time Entry
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        <AuroraCard variant="purple" animate className="p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-muted-foreground">Total Logged (Shown)</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
            {formatHumanDuration(totalSeconds)}
          </p>
        </AuroraCard>
        <AuroraCard variant="blue" animate className="p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-muted-foreground">Sessions Shown</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{sessions.length}</p>
        </AuroraCard>
        <AuroraCard variant="green" animate className="col-span-2 p-3.5 sm:col-span-1 sm:p-4">
          <p className="text-[11px] sm:text-xs text-muted-foreground">Auto / Manual Split</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
            {autoCount} <span className="text-sm font-medium text-muted-foreground">/ {manualCount}</span>
          </p>
        </AuroraCard>
      </div>

      {/* Filters */}
      <Card className="rounded-[22px]">
        <CardContent className="grid grid-cols-2 gap-2 p-3 sm:gap-3 lg:grid-cols-5">
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            title="From Date"
          />
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            title="To Date"
          />
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger>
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

          <Select value={taskId} onValueChange={setTaskId}>
            <SelectTrigger>
              <SelectValue placeholder="Task" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tasks</SelectItem>
              {tasks.map((t) => (
                <SelectItem key={t._id} value={t._id}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sessionType} onValueChange={setSessionType}>
            <SelectTrigger>
              <SelectValue placeholder="Session Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="automatic">Automatic</SelectItem>
              <SelectItem value="manual">Manual</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Sessions Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No sessions found"
          description="Start a task timer or add a manual time entry to build your activity log."
        />
      ) : (
        <Card className="overflow-hidden rounded-[22px]">
          {/* Mobile Session Card List */}
          <div className="divide-y divide-border/60 md:hidden dark:divide-white/[0.06]">
            {sessions.map((s) => {
              const taskObj =
                typeof s.taskId === 'string' ? null : (s.taskId as Task);
              const catObj =
                typeof s.categoryId === 'string' ? null : (s.categoryId as Category);
              const start = new Date(s.startTime);
              const end = s.endTime ? new Date(s.endTime) : null;

              return (
                <div key={s._id} className="space-y-2 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {taskObj?.title || 'Task'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {catObj && (
                          <span
                            className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium"
                            style={{ backgroundColor: `${catObj.color}20`, color: catObj.color }}
                          >
                            {catObj.name}
                          </span>
                        )}
                        <Badge
                          variant={s.sessionType === 'manual' ? 'warning' : 'secondary'}
                          className="h-5 px-1.5 text-[10px] capitalize"
                        >
                          {s.sessionType}
                        </Badge>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
                      {formatHumanDuration(s.duration)}
                    </span>
                  </div>

                  {s.notes && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{s.notes}</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {start.toLocaleDateString()} ·{' '}
                      {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                      {end
                        ? end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : 'Running'}
                    </p>
                    {s.sessionType === 'manual' && (
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="Edit manual session"
                          onClick={() => {
                            setEditingSession(s);
                            setManualOpen(true);
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          aria-label="Delete manual session"
                          onClick={() => setDeleteTarget(s)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Sessions Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border/70 bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground dark:border-white/[0.08] dark:bg-white/[0.03]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Task</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Start – End</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 dark:divide-white/[0.06]">
                {sessions.map((s) => {
                  const taskObj =
                    typeof s.taskId === 'string' ? null : (s.taskId as Task);
                  const catObj =
                    typeof s.categoryId === 'string' ? null : (s.categoryId as Category);
                  const start = new Date(s.startTime);
                  const end = s.endTime ? new Date(s.endTime) : null;

                  return (
                    <tr key={s._id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <p className="font-medium">{taskObj?.title || 'Task'}</p>
                        {s.notes && (
                          <p className="text-xs text-muted-foreground truncate max-w-xs">
                            {s.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {catObj && (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium"
                            style={{ backgroundColor: `${catObj.color}20`, color: catObj.color }}
                          >
                            {catObj.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums">
                        {start.toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums">
                        {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                        {end
                          ? end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : 'Running'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold tabular-nums">
                        {formatHumanDuration(s.duration)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={s.sessionType === 'manual' ? 'warning' : 'secondary'}
                          className="capitalize"
                        >
                          {s.sessionType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {s.sessionType === 'manual' ? (
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => {
                                setEditingSession(s);
                                setManualOpen(true);
                              }}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteTarget(s)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ManualTimeModal
        open={manualOpen}
        onOpenChange={setManualOpen}
        tasks={tasks}
        editingSession={editingSession}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete manual time entry?"
        description="This will remove the time entry and subtract its duration from the task's total time."
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
