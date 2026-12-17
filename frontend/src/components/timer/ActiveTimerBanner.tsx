import { Pause, Square } from 'lucide-react';
import { useTimer } from '@/context/TimerContext';
import { Button } from '@/components/ui/button';
import { formatDurationSeconds } from '@/lib/utils';
import { Task } from '@/types';

export function ActiveTimerBanner() {
  const { activeSession, activeTaskId, elapsedSeconds, isBusy, pauseTimer, stopTimer } =
    useTimer();

  if (!activeSession || !activeTaskId) return null;

  const taskTitle =
    typeof activeSession.taskId === 'string'
      ? 'Active Task'
      : (activeSession.taskId as Task).title;

  return (
    <div className="glow-box flex items-center gap-1.5 sm:gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 py-1 pl-2.5 pr-1 sm:pl-3 sm:pr-1.5 text-xs backdrop-blur-md">
      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
      <span className="hidden sm:inline max-w-[150px] truncate font-medium">{taskTitle}</span>
      <span className="font-mono text-[11px] sm:text-xs font-semibold text-emerald-400 tabular-nums">
        {formatDurationSeconds(elapsedSeconds)}
      </span>
      <Button
        size="icon"
        variant="ghost"
        className="h-6 w-6 rounded-full"
        title="Pause"
        aria-label="Pause active timer"
        disabled={isBusy}
        onClick={() => pauseTimer(activeTaskId)}
      >
        <Pause className="h-3 w-3" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="h-6 w-6 rounded-full text-destructive hover:bg-destructive/15 hover:text-destructive"
        title="Stop"
        aria-label="Stop active timer"
        disabled={isBusy}
        onClick={() => stopTimer(activeTaskId, false)}
      >
        <Square className="h-3 w-3" />
      </Button>
    </div>
  );
}
