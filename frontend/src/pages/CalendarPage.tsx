import { useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin, { EventResizeDoneArg } from '@fullcalendar/interaction';
import { DateSelectArg, EventClickArg, EventDropArg } from '@fullcalendar/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { calendarApi } from '@/api/calendar.api';
import { categoriesApi } from '@/api/categories.api';
import { tasksApi } from '@/api/tasks.api';
import { getApiErrorMessage } from '@/api/client';
import { useToast } from '@/components/common/ToastProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal';
import { TaskFormModal, TaskFormValues } from '@/components/tasks/TaskFormModal';
import { ManualTimeModal } from '@/components/timer/ManualTimeModal';
import { TaskTimerControls } from '@/components/timer/TaskTimerControls';
import { Card, CardContent } from '@/components/ui/card';
import { Task } from '@/types';

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalTimeStr(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function CalendarPage({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [range, setRange] = useState<{ start?: string; end?: string }>({});
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [manualTaskId, setManualTaskId] = useState<string | null>(null);
  const [defaultSchedule, setDefaultSchedule] = useState<{
    date?: string;
    startTime?: string;
    endTime?: string;
  } | null>(null);

  const { data: events = [] } = useQuery({
    queryKey: ['calendar', 'events', range.start, range.end],
    queryFn: () => calendarApi.getEvents(range.start, range.end),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['task'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const rescheduleMutation = useMutation({
    mutationFn: ({
      taskId,
      start,
      end,
      allDay,
    }: {
      taskId: string;
      start: Date;
      end: Date | null;
      allDay: boolean;
    }) => {
      const scheduledDate = toLocalDateStr(start);
      if (allDay) {
        return tasksApi.update(taskId, {
          scheduledDate,
          scheduledStartTime: null,
          scheduledEndTime: null,
        });
      }
      const effectiveEnd = end || new Date(start.getTime() + 60 * 60 * 1000);
      return tasksApi.update(taskId, {
        scheduledDate,
        scheduledStartTime: toLocalTimeStr(start),
        scheduledEndTime: toLocalTimeStr(effectiveEnd),
      });
    },
    onSuccess: () => {
      invalidate();
      toast({ title: 'Task schedule updated', variant: 'success' });
    },
    onError: (err) => {
      invalidate();
      toast({ title: 'Reschedule failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const saveTaskMutation = useMutation({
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
      invalidate();
      toast({ title: editingTask ? 'Task updated' : 'Task scheduled', variant: 'success' });
      setFormOpen(false);
      setEditingTask(null);
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast({ title: 'Task deleted', variant: 'success' });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const handleSelectSlot = (info: DateSelectArg) => {
    const date = toLocalDateStr(info.start);
    const startTime = info.allDay ? '09:00' : toLocalTimeStr(info.start);
    const endTime = info.allDay
      ? '10:00'
      : toLocalTimeStr(info.end || new Date(info.start.getTime() + 60 * 60 * 1000));
    setEditingTask(null);
    setDefaultSchedule({ date, startTime, endTime });
    setFormOpen(true);
  };

  const handleEventClick = (info: EventClickArg) => {
    const props = info.event.extendedProps as { kind?: string; taskId?: string; description?: string };
    if (props.kind === 'task' && props.taskId) {
      setSelectedTaskId(props.taskId);
    } else if (props.kind === 'reminder') {
      toast({
        title: info.event.title,
        description: props.description || 'Scheduled reminder',
        variant: 'info',
      });
    }
  };

  const handleEventDrop = (info: EventDropArg) => {
    const props = info.event.extendedProps as { kind?: string; taskId?: string };
    if (props.kind !== 'task' || !props.taskId || !info.event.start) {
      info.revert();
      return;
    }
    rescheduleMutation.mutate({
      taskId: props.taskId,
      start: info.event.start,
      end: info.event.end,
      allDay: info.event.allDay,
    });
  };

  const handleEventResize = (info: EventResizeDoneArg) => {
    const props = info.event.extendedProps as { kind?: string; taskId?: string };
    if (props.kind !== 'task' || !props.taskId || !info.event.start) {
      info.revert();
      return;
    }
    rescheduleMutation.mutate({
      taskId: props.taskId,
      start: info.event.start,
      end: info.event.end,
      allDay: info.event.allDay,
    });
  };

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 640;

  const calendarContent = (
    <div className="fc-theme-wrapper">
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView={isMobileViewport ? 'timeGridDay' : 'timeGridWeek'}
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay',
        }}
        height="auto"
        selectable
        editable
        eventResizableFromStart
        nowIndicator
        events={events}
        datesSet={(arg) =>
          setRange({
            start: arg.startStr.slice(0, 10),
            end: arg.endStr.slice(0, 10),
          })
        }
        select={handleSelectSlot}
        eventClick={handleEventClick}
        eventDrop={handleEventDrop}
        eventResize={handleEventResize}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      {!embedded && (
        <PageHeader
          title="Calendar"
          description="Drag & drop or resize tasks to schedule. Click any slot to create a task."
        />
      )}

      {embedded ? (
        calendarContent
      ) : (
        <Card className="rounded-[22px]">
          <CardContent className="p-3 sm:p-5">{calendarContent}</CardContent>
        </Card>
      )}

      <TaskFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        categories={categories}
        editingTask={editingTask}
        defaultSchedule={defaultSchedule}
        isSubmitting={saveTaskMutation.isPending}
        onSubmit={(vals) => saveTaskMutation.mutate(vals)}
      />

      <TaskDetailModal
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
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
        description={`This will permanently delete "${deleteTarget?.title}" and its time sessions.`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
