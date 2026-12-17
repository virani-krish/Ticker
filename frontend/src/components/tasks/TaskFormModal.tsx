import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Category, Task } from '@/types';
import { Button } from '@/components/ui/button';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(180),
  description: z.string().trim().max(2000).optional(),
  categoryId: z.string().min(1, 'Category is required'),
  priority: z.enum(['Low', 'Medium', 'High']),
  status: z.enum(['Pending', 'In Progress', 'Paused', 'Completed']),
  scheduledDate: z.string().optional(),
  scheduledStartTime: z.string().optional(),
  scheduledEndTime: z.string().optional(),
  dueDate: z.string().optional(),
  estimatedDuration: z.coerce.number().min(0).max(10000),
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;

interface TaskFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  editingTask?: Task | null;
  defaultSchedule?: { date?: string; startTime?: string; endTime?: string } | null;
  isSubmitting?: boolean;
  onSubmit: (values: TaskFormValues) => void;
}

export function TaskFormModal({
  open,
  onOpenChange,
  categories,
  editingTask,
  defaultSchedule,
  isSubmitting,
  onSubmit,
}: TaskFormModalProps) {
  const activeCategories = categories.filter(
    (c) =>
      c.status === 'Active' ||
      (editingTask &&
        (typeof editingTask.categoryId === 'string'
          ? editingTask.categoryId === c._id
          : editingTask.categoryId?._id === c._id))
  );

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      categoryId: activeCategories[0]?._id || '',
      priority: 'Medium',
      status: 'Pending',
      scheduledDate: '',
      scheduledStartTime: '',
      scheduledEndTime: '',
      dueDate: '',
      estimatedDuration: 30,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      const catId =
        typeof editingTask.categoryId === 'string'
          ? editingTask.categoryId
          : editingTask.categoryId?._id || '';
      form.reset({
        title: editingTask.title,
        description: editingTask.description || '',
        categoryId: catId,
        priority: editingTask.priority,
        status: editingTask.status,
        scheduledDate: editingTask.scheduledDate || '',
        scheduledStartTime: editingTask.scheduledStartTime || '',
        scheduledEndTime: editingTask.scheduledEndTime || '',
        dueDate: editingTask.dueDate ? editingTask.dueDate.slice(0, 10) : '',
        estimatedDuration: editingTask.estimatedDuration || 0,
      });
    } else {
      form.reset({
        title: '',
        description: '',
        categoryId: activeCategories[0]?._id || '',
        priority: 'Medium',
        status: 'Pending',
        scheduledDate: defaultSchedule?.date || '',
        scheduledStartTime: defaultSchedule?.startTime || '',
        scheduledEndTime: defaultSchedule?.endTime || '',
        dueDate: '',
        estimatedDuration: 30,
      });
    }
  }, [open, editingTask, defaultSchedule, categories]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{editingTask ? 'Edit Task' : 'Create New Task'}</DialogTitle>
          <DialogDescription>
            Assign a dynamic category, schedule, and estimated duration.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title *</Label>
            <Input
              id="task-title"
              placeholder="e.g. Build REST API authentication"
              {...form.register('title')}
            />
            {form.formState.errors.title && (
              <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Description</Label>
            <Textarea
              id="task-desc"
              placeholder="Add notes, scope, or acceptance criteria..."
              {...form.register('description')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Select
                value={form.watch('categoryId')}
                onValueChange={(v) => form.setValue('categoryId', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {activeCategories.map((cat) => (
                    <SelectItem key={cat._id} value={cat._id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.categoryId && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.categoryId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select
                value={form.watch('priority')}
                onValueChange={(v) => form.setValue('priority', v as TaskFormValues['priority'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Low">Low</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={form.watch('status')}
                onValueChange={(v) => form.setValue('status', v as TaskFormValues['status'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pending">Pending</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Paused">Paused</SelectItem>
                  <SelectItem value="Completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="scheduledDate">Scheduled Date</Label>
              <Input id="scheduledDate" type="date" {...form.register('scheduledDate')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="scheduledStartTime">Start Time</Label>
              <Input id="scheduledStartTime" type="time" step={60} {...form.register('scheduledStartTime')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="scheduledEndTime">End Time</Label>
              <Input id="scheduledEndTime" type="time" step={60} {...form.register('scheduledEndTime')} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dueDate">Due Date</Label>
              <Input id="dueDate" type="date" {...form.register('dueDate')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="estimatedDuration">Estimated Duration (mins)</Label>
              <Input
                id="estimatedDuration"
                type="number"
                min={0}
                {...form.register('estimatedDuration')}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-5 font-semibold text-white shadow-lg shadow-primary/25 hover:opacity-95"
            >
              {isSubmitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
