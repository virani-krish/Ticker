import { api } from './client';

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end?: string;
  allDay?: boolean;
  editable?: boolean;
  backgroundColor: string;
  borderColor: string;
  extendedProps: {
    kind: 'task' | 'reminder';
    taskId?: string;
    reminderId?: string;
    status?: string;
    priority?: string;
    categoryName?: string;
    estimatedDuration?: number;
    actualTimeSpent?: number;
    description?: string;
    recurrence?: string;
  };
}

export const calendarApi = {
  async getEvents(start?: string, end?: string): Promise<CalendarEvent[]> {
    const { data } = await api.get<{ success: boolean; events: CalendarEvent[] }>(
      '/calendar/events',
      { params: { start, end } }
    );
    return data.events;
  },
};
