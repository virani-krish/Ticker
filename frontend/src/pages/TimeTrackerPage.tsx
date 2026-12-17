import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, Play, Plus } from 'lucide-react';
import { tasksApi } from '@/api/tasks.api';
import { sessionsApi } from '@/api/sessions.api';
import { useTimer } from '@/context/TimerContext';
import { Category, Task } from '@/types';
import { CategoryIcon } from '@/components/common/CategoryIcon';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { ManualTimeModal } from '@/components/timer/ManualTimeModal';
import { QuickTrackBar } from '@/components/timer/QuickTrackBar';
import { TaskTimerControls } from '@/components/timer/TaskTimerControls';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDurationSeconds, formatHumanDuration } from '@/lib/utils';

export function TimeTrackerPage() {
  const { activeSession, elapsedSeconds } = useTimer();
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTaskId, setManualTaskId] = useState<string | undefined>(undefined);

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
  });

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const { data: todaySessions = [] } = useQuery({
    queryKey: ['sessions', 'today', todayStr],
    queryFn: () => sessionsApi.listHistory({ startDate: todayStr, endDate: todayStr }),
  });

  const activeTask =
    activeSession && typeof activeSession.taskId !== 'string'
      ? (activeSession.taskId as Task)
      : null;
  const activeCat =
    activeSession && typeof activeSession.categoryId !== 'string'
      ? (activeSession.categoryId as Category)
      : null;

  const trackableTasks = tasks.filter((t) => t.status !== 'Completed');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Time Tracker"
        description="Server-authoritative live timer. Sessions persist accurately across refreshes."
        actions={
          <Button
            variant="outline"
            className="h-8 rounded-full text-xs"
            onClick={() => {
              setManualTaskId(undefined);
              setManualOpen(true);
            }}
            disabled={tasks.length === 0}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Manual Time
          </Button>
        }
      />

      {/* 1-Click Quick Start / Log Past Activity */}
      <QuickTrackBar tasks={tasks} />

      {/* Live Focus Card */}
      <AuroraCard
        variant={activeSession && activeCat ? 'custom' : 'purple'}
        accentColor={activeCat?.color}
        intensity={activeSession ? 'hero' : 'subtle'}
        animate={Boolean(activeSession)}
      >
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Currently Running
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeSession && activeTask ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  {activeCat && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                      style={{ backgroundColor: `${activeCat.color}20`, color: activeCat.color }}
                    >
                      <CategoryIcon name={activeCat.icon} className="h-3 w-3" />
                      {activeCat.name}
                    </span>
                  )}
                  <Badge variant="success">Live Session</Badge>
                </div>
                <h3 className="text-xl font-semibold">{activeTask.title}</h3>
                <p className="text-xs text-muted-foreground">
                  Started at {new Date(activeSession.startTime).toLocaleTimeString()} · Prior total:{' '}
                  {formatHumanDuration(activeTask.actualTimeSpent)}
                </p>
              </div>

              <div className="flex flex-col items-start sm:items-end gap-3">
                <div className="font-mono text-4xl font-bold tracking-tight text-primary">
                  {formatDurationSeconds(elapsedSeconds)}
                </div>
                <TaskTimerControls task={activeTask} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Clock className="h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm font-medium">No timer running right now</p>
              <p className="text-xs text-muted-foreground mt-1">
                Pick any task below or use Quick Track above to begin tracking.
              </p>
            </div>
          )}
        </CardContent>
      </AuroraCard>

      {/* Trackable Tasks */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-[22px]">
          <CardHeader>
            <CardTitle>Active & Pending Tasks</CardTitle>
            <CardDescription>Start, pause, resume, or log manual time directly</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {trackableTasks.length === 0 ? (
              <EmptyState
                icon={<Play className="h-5 w-5" />}
                title="No active tasks"
                description="Create a task in the Tasks tab to start tracking time."
              />
            ) : (
              trackableTasks.map((task) => {
                const cat =
                  typeof task.categoryId !== 'string' ? (task.categoryId as Category) : null;
                return (
                  <div
                    key={task._id}
                    className="glow-box flex flex-col gap-2.5 rounded-2xl border border-border/60 bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between dark:bg-white/[0.03]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        {cat && (
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                        )}
                        <p className="truncate text-sm font-medium">{task.title}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Total: {formatHumanDuration(task.actualTimeSpent)} ·{' '}
                        {task.sessionCount ?? 0} sessions
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <TaskTimerControls task={task} compact />
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setManualTaskId(task._id);
                          setManualOpen(true);
                        }}
                      >
                        + Manual
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Today's Completed Sessions */}
        <Card className="rounded-[22px]">
          <CardHeader>
            <CardTitle>Today's Sessions</CardTitle>
            <CardDescription>Recent automatic and manual entries logged today</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {todaySessions.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No completed sessions recorded today yet.
              </p>
            ) : (
              todaySessions.map((s) => {
                const taskTitle =
                  typeof s.taskId === 'string' ? 'Task' : (s.taskId as Task).title;
                const cat =
                  typeof s.categoryId !== 'string' ? (s.categoryId as Category) : null;
                return (
                  <div
                    key={s._id}
                    className="glow-box flex items-center justify-between rounded-2xl border border-border/60 bg-muted/30 px-3.5 py-2.5 text-xs dark:bg-white/[0.03]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        {cat && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                        )}
                        <span className="font-medium truncate">{taskTitle}</span>
                        <Badge
                          variant={s.sessionType === 'manual' ? 'warning' : 'secondary'}
                          className="text-[10px] px-1.5 py-0"
                        >
                          {s.sessionType}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">
                        {new Date(s.startTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        –{' '}
                        {s.endTime
                          ? new Date(s.endTime).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Now'}
                      </p>
                    </div>
                    <span className="font-semibold shrink-0">
                      {formatHumanDuration(s.duration)}
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <ManualTimeModal
        open={manualOpen}
        onOpenChange={setManualOpen}
        tasks={tasks}
        defaultTaskId={manualTaskId}
      />
    </div>
  );
}
