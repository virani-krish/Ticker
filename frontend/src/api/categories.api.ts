import { api } from './client';
import { Category } from '@/types';

export interface CategoryInput {
  name: string;
  description?: string;
  color: string;
  icon: string;
  status?: 'Active' | 'Inactive';
}

export const categoriesApi = {
  async list(status?: 'Active' | 'Inactive'): Promise<Category[]> {
    const { data } = await api.get<{ success: boolean; categories: Category[] }>('/categories', {
      params: status ? { status } : undefined,
    });
    return data.categories;
  },
  async create(payload: CategoryInput): Promise<Category> {
    const { data } = await api.post<{ success: boolean; category: Category }>('/categories', payload);
    return data.category;
  },
  async update(id: string, payload: Partial<CategoryInput>): Promise<Category> {
    const { data } = await api.put<{ success: boolean; category: Category }>(
      `/categories/${id}`,
      payload
    );
    return data.category;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/categories/${id}`);
  },
};
