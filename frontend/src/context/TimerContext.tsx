import React, { createContext, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sessionsApi } from '@/api/sessions.api';
import { getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastProvider';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Task, TimeSession } from '@/types';

interface ConflictState {
  targetTaskId: string;
  activeTaskTitle: string;
}

interface TimerContextValue {
  activeSession: TimeSession | null;
  activeTaskId: string | null;
  elapsedSeconds: number;
  isBusy: boolean;
  startTimer: (taskId: string) => Promise<void>;
  pauseTimer: (taskId: string) => Promise<void>;
  resumeTimer: (taskId: string) => Promise<void>;
  stopTimer: (taskId: string, completeTask?: boolean) => Promise<void>;
}

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [conflict, setConflict] = useState<ConflictState | null>(null);

  const { data: activeSession = null } = useQuery({
    queryKey: ['active-session'],
    queryFn: sessionsApi.getActive,
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  // Server-authoritative live clock calculation
  useEffect(() => {
    if (!activeSession?.startTime) {
      setElapsedSeconds(0);
      return;
    }

    const computeElapsed = () => {
      const startMs = new Date(activeSession.startTime).getTime();
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };

    computeElapsed();
    const interval = window.setInterval(computeElapsed, 1000);
    return () => window.clearInterval(interval);
  }, [activeSession?._id, activeSession?.startTime]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['active-session'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['task'] });
    queryClient.invalidateQueries({ queryKey: ['sessions'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['goals'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const startMutation = useMutation({
    mutationFn: ({ taskId, forceSwitch }: { taskId: string; forceSwitch?: boolean }) =>
      sessionsApi.start(taskId, Boolean(forceSwitch)),
    onSuccess: () => {
      invalidateAll();
      setConflict(null);
      toast({ title: 'Timer started', variant: 'success' });
    },
    onError: (err, vars) => {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        const details = err.response.data?.details as { activeTaskTitle?: string } | undefined;
        setConflict({
          targetTaskId: vars.taskId,
          activeTaskTitle: details?.activeTaskTitle || 'another task',
        });
        return;
      }
      toast({ title: 'Failed to start timer', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: (taskId: string) => sessionsApi.pause(taskId),
    onSuccess: () => {
      invalidateAll();
      toast({ title: 'Timer paused', variant: 'info' });
    },
    onError: (err) => {
      toast({ title: 'Failed to pause timer', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const stopMutation = useMutation({
    mutationFn: ({ taskId, completeTask }: { taskId: string; completeTask?: boolean }) =>
      sessionsApi.stop(taskId, Boolean(completeTask)),
    onSuccess: (_data, vars) => {
      invalidateAll();
      toast({
        title: vars.completeTask ? 'Session stopped & task completed' : 'Timer stopped',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Failed to stop timer', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const activeTaskId = activeSession
    ? typeof activeSession.taskId === 'string'
      ? activeSession.taskId
      : (activeSession.taskId as Task)._id
    : null;

  return (
    <TimerContext.Provider
      value={{
        activeSession,
        activeTaskId,
        elapsedSeconds,
        isBusy: startMutation.isPending || pauseMutation.isPending || stopMutation.isPending,
        startTimer: async (taskId) => {
          await startMutation.mutateAsync({ taskId }).catch(() => undefined);
        },
        pauseTimer: async (taskId) => {
          await pauseMutation.mutateAsync(taskId).catch(() => undefined);
        },
        resumeTimer: async (taskId) => {
          await startMutation.mutateAsync({ taskId }).catch(() => undefined);
        },
        stopTimer: async (taskId, completeTask = false) => {
          await stopMutation.mutateAsync({ taskId, completeTask }).catch(() => undefined);
        },
      }}
    >
      {children}

      <ConfirmDialog
        open={Boolean(conflict)}
        onOpenChange={(open) => !open && setConflict(null)}
        title="Switch active timer?"
        description={`"${conflict?.activeTaskTitle}" is currently running. Do you want to stop it and start tracking this task instead?`}
        confirmLabel="Stop Previous & Start"
        isLoading={startMutation.isPending}
        onConfirm={() => {
          if (conflict) {
            startMutation.mutate({ taskId: conflict.targetTaskId, forceSwitch: true });
          }
        }}
      />
    </TimerContext.Provider>
  );
}

export function useTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimer must be used within TimerProvider');
  return ctx;
}
