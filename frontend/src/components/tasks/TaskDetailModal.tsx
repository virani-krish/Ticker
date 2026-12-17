import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Clock, Edit2, Layers, Trash2 } from 'lucide-react';
import { getApiErrorMessage } from '@/api/client';
import { tasksApi } from '@/api/tasks.api';
import { useTimer } from '@/context/TimerContext';
import { Category, Task } from '@/types';
import { CategoryIcon } from '@/components/common/CategoryIcon';
import { useToast } from '@/components/common/ToastProvider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { formatHumanDuration } from '@/lib/utils';

interface TaskDetailModalProps {
  taskId: string | null;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  timerActions?: (task: Task) => React.ReactNode;
  onAddManualTime?: (task: Task) => void;
}

export function TaskDetailModal({
  taskId,
  onClose,
  onEdit,
  onDelete,
  timerActions,
  onAddManualTime,
}: TaskDetailModalProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { activeTaskId } = useTimer();

  const { data, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasksApi.getById(taskId!),
    enabled: Boolean(taskId),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => tasksApi.update(id, { status: 'Completed' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({ title: 'Task marked as completed', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Failed to complete task',
        description: getApiErrorMessage(err),
        variant: 'error',
      });
    },
  });

  const task = data?.task;
  const sessions = data?.sessions || [];
  const category = task && typeof task.categoryId !== 'string' ? (task.categoryId as Category) : null;
  const isTimerRunningHere = Boolean(task && activeTaskId === task._id);

  return (
    <Dialog open={Boolean(taskId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[620px]">
        {isLoading || !task ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2 pr-6">
                {category && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: `${category.color}20`, color: category.color }}
                  >
                    <CategoryIcon name={category.icon} className="h-3 w-3" />
                    {category.name}
                  </span>
                )}
                <Badge variant="outline">{task.priority} Priority</Badge>
                <Badge
                  variant={
                    task.status === 'Completed'
                      ? 'success'
                      : task.status === 'In Progress'
                        ? 'default'
                        : 'secondary'
                  }
                >
                  {task.status}
                </Badge>
              </div>
              <DialogTitle className="pt-1 text-xl">{task.title}</DialogTitle>
              <DialogDescription>
                {task.description || 'No description provided for this task.'}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-3 text-xs">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-muted-foreground">Actual Time</p>
                  <p className="font-semibold">{formatHumanDuration(task.actualTimeSpent)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-muted-foreground">Sessions</p>
                  <p className="font-semibold">{sessions.length} recorded</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-muted-foreground">Scheduled</p>
                  <p className="font-semibold">
                    {task.scheduledDate
                      ? `${task.scheduledDate}${task.scheduledStartTime ? ` · ${task.scheduledStartTime}` : ''}`
                      : 'Unscheduled'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-y py-3">
              <div className="flex flex-wrap items-center gap-2">
                {timerActions?.(task)}
                {task.status !== 'Completed' && !isTimerRunningHere && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={completeMutation.isPending}
                    onClick={() => completeMutation.mutate(task._id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    {completeMutation.isPending ? 'Completing...' : 'Complete Task'}
                  </Button>
                )}
                {onAddManualTime && (
                  <Button variant="outline" size="sm" onClick={() => onAddManualTime(task)}>
                    + Add Manual Time
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(task);
                  }}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onDelete(task);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Session Breakdown</h4>
              {sessions.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">
                  No time sessions recorded yet.
                </p>
              ) : (
                <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {sessions.map((s, idx) => (
                    <div
                      key={s._id}
                      className="flex items-center justify-between rounded-md border px-3 py-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">Session {sessions.length - idx}</span>
                          <Badge
                            variant={s.sessionType === 'manual' ? 'warning' : 'secondary'}
                            className="text-[10px] px-1.5 py-0"
                          >
                            {s.sessionType}
                          </Badge>
                          {s.status === 'active' && (
                            <Badge variant="default" className="text-[10px] px-1.5 py-0">
                              Live
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground">
                          {new Date(s.startTime).toLocaleString()}
                          {s.notes ? ` · ${s.notes}` : ''}
                        </p>
                      </div>
                      <span className="font-semibold">
                        {s.status === 'active' ? 'Running' : formatHumanDuration(s.duration)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
