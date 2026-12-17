import { api } from './client';
import { Goal, Reminder, Task, TimeSession } from '@/types';

export interface CategoryStat {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  totalSeconds: number;
  hours: number;
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  actualHours: number;
  plannedHours: number;
  actualSeconds: number;
  plannedMinutes: number;
  sessions: number;
}

export interface DashboardSummary {
  today: {
    date: string;
    totalSeconds: number;
    totalActivities: number;
    completedTasks: number;
    pendingTasks: number;
    goalProgressPercentage: number;
    categories: CategoryStat[];
    tasks: Task[];
  };
  weekly: {
    startDate: string;
    endDate: string;
    totalSeconds: number;
    goalProgressPercentage: number;
    categories: CategoryStat[];
    dailySeries: DailySeriesPoint[];
    completedVsPending: {
      completed: number;
      pending: number;
    };
  };
  activeSession: TimeSession | null;
  upcomingReminders: Reminder[];
  activeGoals: Goal[];
}

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const { data } = await api.get<{ success: boolean } & DashboardSummary>('/dashboard/summary');
    return data;
  },
};
