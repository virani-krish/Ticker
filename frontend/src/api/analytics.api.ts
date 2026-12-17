import { api } from './client';
import { Goal, Task } from '@/types';
import { CategoryStat, DailySeriesPoint } from './dashboard.api';

export interface TopTaskStat {
  taskId: string;
  title: string;
  status: string;
  estimatedDuration: number;
  categoryName?: string;
  categoryColor?: string;
  totalSeconds: number;
  sessionCount: number;
}

export interface AnalyticsReport {
  startDate: string;
  endDate: string;
  totalSeconds: number;
  totalHours: number;
  totalSessions: number;
  dailyAverageHours: number;
  completedTasksCount: number;
  completedTasks: Task[];
  categories: CategoryStat[];
  topCategories: CategoryStat[];
  topTasks: TopTaskStat[];
  dailySeries: DailySeriesPoint[];
  goals: Goal[];
  goalCompletionRate: number;
}

export const analyticsApi = {
  async getDaily(): Promise<AnalyticsReport> {
    const { data } = await api.get<{ success: boolean; report: AnalyticsReport }>(
      '/analytics/daily'
    );
    return data.report;
  },
  async getWeekly(): Promise<AnalyticsReport> {
    const { data } = await api.get<{ success: boolean; report: AnalyticsReport }>(
      '/analytics/weekly'
    );
    return data.report;
  },
  async getMonthly(): Promise<AnalyticsReport> {
    const { data } = await api.get<{ success: boolean; report: AnalyticsReport }>(
      '/analytics/monthly'
    );
    return data.report;
  },
  async getCustom(startDate: string, endDate: string): Promise<AnalyticsReport> {
    const { data } = await api.get<{ success: boolean; report: AnalyticsReport }>(
      '/analytics/custom',
      { params: { startDate, endDate } }
    );
    return data.report;
  },
};
