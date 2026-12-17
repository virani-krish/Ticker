import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit2, FolderKanban, Plus, Power, Trash2 } from 'lucide-react';
import { categoriesApi } from '@/api/categories.api';
import { getApiErrorMessage } from '@/api/client';
import { Category } from '@/types';
import { AVAILABLE_CATEGORY_ICONS, CategoryIcon } from '@/components/common/CategoryIcon';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastProvider';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const PRESET_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#8b5cf6',
  '#ef4444',
  '#3b82f6',
];

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  description: z.string().trim().max(250).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  icon: z.string().min(1),
  status: z.enum(['Active', 'Inactive']),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      description: '',
      color: '#6366f1',
      icon: 'Folder',
      status: 'Active',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      description: '',
      color: '#6366f1',
      icon: 'Folder',
      status: 'Active',
    });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    form.reset({
      name: cat.name,
      description: cat.description,
      color: cat.color,
      icon: cat.icon,
      status: cat.status,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: CategoryFormValues) =>
      editing ? categoriesApi.update(editing._id, values) : categoriesApi.create(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({
        title: editing ? 'Category updated' : 'Category created',
        variant: 'success',
      });
      setModalOpen(false);
    },
    onError: (err) => {
      toast({ title: 'Could not save category', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (cat: Category) =>
      categoriesApi.update(cat._id, {
        status: cat.status === 'Active' ? 'Inactive' : 'Active',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast({ title: 'Category status updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => categoriesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast({ title: 'Category deleted', variant: 'success' });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Database-driven categories synced dynamically across tasks, goals, calendar, and analytics."
        actions={
          <Button
            size="sm"
            onClick={openCreate}
            className="h-8 rounded-full bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-3.5 text-xs font-semibold text-white shadow-md shadow-primary/25 hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            New Category
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No categories found"
          description="Create your first category to start organizing tasks and tracking time."
          actionLabel="Create Category"
          onAction={openCreate}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <AuroraCard
              key={cat._id}
              variant="custom"
              accentColor={cat.color}
              animate={cat.status === 'Active'}
              className="transition-transform duration-200 hover:-translate-y-0.5"
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10"
                      style={{
                        backgroundColor: `${cat.color}22`,
                        color: cat.color,
                      }}
                    >
                      <CategoryIcon name={cat.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{cat.name}</CardTitle>
                      <Badge
                        variant={cat.status === 'Active' ? 'success' : 'secondary'}
                        className="mt-1"
                      >
                        {cat.status}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={cat.status === 'Active' ? 'Deactivate' : 'Activate'}
                      onClick={() => toggleStatusMutation.mutate(cat)}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Edit"
                      onClick={() => openEdit(cat)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      title="Delete"
                      onClick={() => setDeleteTarget(cat)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pb-6">
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {cat.description || 'No description provided.'}
                </p>
              </CardContent>
            </AuroraCard>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'Create Category'}</DialogTitle>
            <DialogDescription>
              Categories automatically update across all forms, filters, and analytics.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input id="cat-name" placeholder="e.g. Research" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Description</Label>
              <Textarea
                id="cat-desc"
                placeholder="What activities belong to this category?"
                {...form.register('description')}
              />
            </div>

            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap items-center gap-2">
                {PRESET_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => form.setValue('color', hex)}
                    className={cn(
                      'h-7 w-7 rounded-full border-2 transition-transform',
                      form.watch('color') === hex
                        ? 'scale-110 border-foreground'
                        : 'border-transparent'
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <Input
                  type="color"
                  className="h-8 w-12 p-1 cursor-pointer"
                  value={form.watch('color')}
                  onChange={(e) => form.setValue('color', e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="grid grid-cols-8 gap-1.5">
                {AVAILABLE_CATEGORY_ICONS.map((iconName) => (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() => form.setValue('icon', iconName)}
                    className={cn(
                      'flex h-9 items-center justify-center rounded-xl border transition-colors',
                      form.watch('icon') === iconName
                        ? 'border-primary/70 bg-primary/15 text-primary ring-2 ring-primary/20'
                        : 'border-border/70 bg-white/[0.02] hover:border-white/[0.18] hover:bg-accent dark:border-white/[0.08]'
                    )}
                    title={iconName}
                  >
                    <CategoryIcon name={iconName} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saveMutation.isPending}
                className="rounded-xl bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-5 font-semibold text-white shadow-lg shadow-primary/25 hover:opacity-95"
              >
                {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete category?"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Categories with existing tasks must be deactivated or have tasks reassigned first.`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
