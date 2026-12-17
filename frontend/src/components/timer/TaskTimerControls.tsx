import { CheckCircle2, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { useTimer } from '@/context/TimerContext';
import { Button } from '@/components/ui/button';
import { formatDurationSeconds } from '@/lib/utils';
import { Task } from '@/types';

export function TaskTimerControls({
  task,
  compact = false,
}: {
  task: Task;
  compact?: boolean;
}) {
  const { activeTaskId, elapsedSeconds, isBusy, startTimer, pauseTimer, resumeTimer, stopTimer } =
    useTimer();

  const isRunning = activeTaskId === task._id;

  if (task.status === 'Completed') {
    return null;
  }

  if (isRunning) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 font-mono text-xs font-semibold text-primary">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          {formatDurationSeconds(elapsedSeconds)}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={isBusy}
          onClick={() => pauseTimer(task._id)}
          title="Pause"
        >
          <Pause className="h-3.5 w-3.5" />
          {!compact && 'Pause'}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={isBusy}
          onClick={() => stopTimer(task._id, false)}
          title="Stop"
        >
          <Square className="h-3.5 w-3.5" />
          {!compact && 'Stop'}
        </Button>
        {!compact && (
          <Button
            size="sm"
            variant="secondary"
            disabled={isBusy}
            onClick={() => stopTimer(task._id, true)}
            title="Stop and mark completed"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            Stop & Complete
          </Button>
        )}
      </div>
    );
  }

  const isPaused = task.status === 'Paused' || task.actualTimeSpent > 0;

  return (
    <Button
      size="sm"
      variant={isPaused ? 'secondary' : 'default'}
      disabled={isBusy}
      onClick={() => (isPaused ? resumeTimer(task._id) : startTimer(task._id))}
    >
      {isPaused ? <RotateCcw className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      {isPaused ? 'Resume' : 'Start'}
    </Button>
  );
}
