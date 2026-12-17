import { api } from './client';
import { Note, NoteColor } from '@/types';

export interface NoteInput {
  title: string;
  content?: string;
  categoryId?: string | null;
  relatedTaskId?: string | null;
  color?: NoteColor;
  tags?: string[];
  isPinned?: boolean;
}

export interface NoteStats {
  total: number;
  pinned: number;
  linked: number;
}

export interface NoteQueryParams {
  search?: string;
  categoryId?: string;
  pinned?: boolean;
}

export const notesApi = {
  async list(params?: NoteQueryParams): Promise<{ notes: Note[]; stats: NoteStats }> {
    const { data } = await api.get<{
      success: boolean;
      notes: Note[];
      stats: NoteStats;
    }>('/notes', {
      params: {
        search: params?.search || undefined,
        categoryId: params?.categoryId || undefined,
        pinned: params?.pinned ? 'true' : undefined,
      },
    });
    return { notes: data.notes, stats: data.stats };
  },
  async create(payload: NoteInput): Promise<Note> {
    const { data } = await api.post<{ success: boolean; note: Note }>('/notes', payload);
    return data.note;
  },
  async update(id: string, payload: Partial<NoteInput>): Promise<Note> {
    const { data } = await api.put<{ success: boolean; note: Note }>(`/notes/${id}`, payload);
    return data.note;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/notes/${id}`);
  },
};
