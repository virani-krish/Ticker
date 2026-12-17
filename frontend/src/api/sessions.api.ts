import { api } from './client';
import { TimeSession } from '@/types';

export interface ManualTimeInput {
  date: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  notes?: string;
}

export interface SessionHistoryFilters {
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  taskId?: string;
  sessionType?: 'automatic' | 'manual';
}

export const sessionsApi = {
  async getActive(): Promise<TimeSession | null> {
    const { data } = await api.get<{ success: boolean; session: TimeSession | null }>(
      '/sessions/active'
    );
    return data.session;
  },
  async start(taskId: string, forceSwitch = false): Promise<TimeSession> {
    const { data } = await api.post<{ success: boolean; session: TimeSession }>(
      `/tasks/${taskId}/start`,
      { forceSwitch }
    );
    return data.session;
  },
  async pause(taskId: string): Promise<TimeSession> {
    const { data } = await api.post<{ success: boolean; session: TimeSession }>(
      `/tasks/${taskId}/pause`
    );
    return data.session;
  },
  async resume(taskId: string, forceSwitch = false): Promise<TimeSession> {
    const { data } = await api.post<{ success: boolean; session: TimeSession }>(
      `/tasks/${taskId}/resume`,
      { forceSwitch }
    );
    return data.session;
  },
  async stop(taskId: string, completeTask = false): Promise<TimeSession> {
    const { data } = await api.post<{ success: boolean; session: TimeSession }>(
      `/tasks/${taskId}/stop`,
      { completeTask }
    );
    return data.session;
  },
  async addManualTime(taskId: string, payload: ManualTimeInput) {
    const { data } = await api.post<{
      success: boolean;
      session: TimeSession;
      actualTimeSpent: number;
    }>(`/tasks/${taskId}/manual-time`, payload);
    return data;
  },
  async getTaskSessions(taskId: string): Promise<TimeSession[]> {
    const { data } = await api.get<{ success: boolean; sessions: TimeSession[] }>(
      `/tasks/${taskId}/sessions`
    );
    return data.sessions;
  },
  async listHistory(filters?: SessionHistoryFilters): Promise<TimeSession[]> {
    const { data } = await api.get<{ success: boolean; sessions: TimeSession[] }>('/sessions', {
      params: filters,
    });
    return data.sessions;
  },
  async updateManualSession(sessionId: string, payload: Partial<ManualTimeInput>) {
    const { data } = await api.put<{ success: boolean; session: TimeSession }>(
      `/sessions/${sessionId}`,
      payload
    );
    return data.session;
  },
  async deleteManualSession(sessionId: string): Promise<void> {
    await api.delete(`/sessions/${sessionId}`);
  },
};
