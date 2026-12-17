import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CheckSquare,
  Edit2,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote,
  Tag,
  Trash2,
} from 'lucide-react';
import { categoriesApi } from '@/api/categories.api';
import { notesApi } from '@/api/notes.api';
import { tasksApi } from '@/api/tasks.api';
import { getApiErrorMessage } from '@/api/client';
import { Category, Note, NoteColor } from '@/types';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastProvider';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Badge } from '@/components/ui/badge';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const noteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(180),
  content: z.string().max(10000).optional(),
  categoryId: z.string().optional(),
  relatedTaskId: z.string().optional(),
  color: z.enum(['none', 'purple', 'blue', 'green', 'orange']),
  tagsText: z.string().optional(),
  isPinned: z.boolean(),
});

type NoteFormValues = z.infer<typeof noteSchema>;

const ACCENT_OPTIONS: {
  id: NoteColor;
  label: string;
  swatch: string;
  ring: string;
  accentBar: string;
  borderTint: string;
}[] = [
  {
    id: 'none',
    label: 'Default',
    swatch: 'bg-zinc-500/40',
    ring: 'ring-white/40',
    accentBar: '',
    borderTint: '',
  },
  {
    id: 'purple',
    label: 'Purple',
    swatch: 'bg-[#d0b3ff]',
    ring: 'ring-[#d0b3ff]/60',
    accentBar: 'bg-gradient-to-r from-[#8b6bff] to-[#d0b3ff]',
    borderTint: 'dark:border-[#d0b3ff]/30',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatch: 'bg-[#70d6ff]',
    ring: 'ring-[#70d6ff]/60',
    accentBar: 'bg-gradient-to-r from-[#38bdf8] to-[#70d6ff]',
    borderTint: 'dark:border-[#70d6ff]/30',
  },
  {
    id: 'green',
    label: 'Green',
    swatch: 'bg-[#86efac]',
    ring: 'ring-[#86efac]/60',
    accentBar: 'bg-gradient-to-r from-[#22c55e] to-[#86efac]',
    borderTint: 'dark:border-[#86efac]/30',
  },
  {
    id: 'orange',
    label: 'Amber',
    swatch: 'bg-[#f7dc6f]',
    ring: 'ring-[#f7dc6f]/60',
    accentBar: 'bg-gradient-to-r from-[#f59e0b] to-[#f7dc6f]',
    borderTint: 'dark:border-[#f7dc6f]/30',
  },
];

function getAccentMeta(color: NoteColor) {
  return ACCENT_OPTIONS.find((o) => o.id === color) || ACCENT_OPTIONS[0];
}

function parseTags(text?: string): string[] {
  if (!text) return [];
  return Array.from(
    new Set(
      text
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 12);
}

function formatUpdatedDate(iso: string): string {
  const dt = new Date(iso);
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['notes', search, categoryFilter, pinnedOnly],
    queryFn: () =>
      notesApi.list({
        search: search.trim() || undefined,
        categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
        pinned: pinnedOnly || undefined,
      }),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
  });

  const form = useForm<NoteFormValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: {
      title: '',
      content: '',
      categoryId: 'none',
      relatedTaskId: 'none',
      color: 'none',
      tagsText: '',
      isPinned: false,
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      title: '',
      content: '',
      categoryId: 'none',
      relatedTaskId: 'none',
      color: 'none',
      tagsText: '',
      isPinned: false,
    });
    setModalOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditing(note);
    const catId = note.categoryId
      ? typeof note.categoryId === 'string'
        ? note.categoryId
        : note.categoryId._id
      : 'none';
    const taskId = note.relatedTaskId
      ? typeof note.relatedTaskId === 'string'
        ? note.relatedTaskId
        : note.relatedTaskId._id
      : 'none';

    form.reset({
      title: note.title,
      content: note.content || '',
      categoryId: catId,
      relatedTaskId: taskId,
      color: note.color || 'none',
      tagsText: (note.tags || []).join(', '),
      isPinned: note.isPinned,
    });
    setModalOpen(true);
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['notes'] });
  };

  const saveMutation = useMutation({
    mutationFn: (vals: NoteFormValues) => {
      const payload = {
        title: vals.title,
        content: vals.content || '',
        categoryId: vals.categoryId && vals.categoryId !== 'none' ? vals.categoryId : null,
        relatedTaskId:
          vals.relatedTaskId && vals.relatedTaskId !== 'none' ? vals.relatedTaskId : null,
        color: vals.color,
        tags: parseTags(vals.tagsText),
        isPinned: vals.isPinned,
      };
      return editing ? notesApi.update(editing._id, payload) : notesApi.create(payload);
    },
    onSuccess: () => {
      invalidate();
      toast({ title: editing ? 'Note updated' : 'Note created', variant: 'success' });
      setModalOpen(false);
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const pinMutation = useMutation({
    mutationFn: (note: Note) => notesApi.update(note._id, { isPinned: !note.isPinned }),
    onSuccess: (_data, note) => {
      invalidate();
      toast({ title: note.isPinned ? 'Note unpinned' : 'Note pinned', variant: 'info' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notesApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast({ title: 'Note deleted', variant: 'success' });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' });
    },
  });

  const notes = data?.notes ?? [];
  const stats = data?.stats ?? { total: 0, pinned: 0, linked: 0 };
  const pinnedNotes = notes.filter((n) => n.isPinned);
  const regularNotes = notes.filter((n) => !n.isPinned);

  const renderNoteCard = (note: Note) => {
    const accent = getAccentMeta(note.color || 'none');
    const cat =
      note.categoryId && typeof note.categoryId !== 'string'
        ? (note.categoryId as Category)
        : null;
    const task =
      note.relatedTaskId && typeof note.relatedTaskId !== 'string'
        ? note.relatedTaskId
        : null;

    return (
      <article
        key={note._id}
        onClick={() => openEdit(note)}
        className={cn(
          'glow-card group relative flex cursor-pointer flex-col overflow-hidden rounded-[22px] border border-border/70 bg-card/90 p-4 transition-all duration-200 hover:border-primary/40 dark:bg-[#101014]',
          accent.borderTint
        )}
      >
        {accent.accentBar && (
          <div aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1', accent.accentBar)} />
        )}

        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-sm sm:text-base font-semibold tracking-tight leading-snug">
            {note.title}
          </h3>
          <div
            className="flex items-center gap-0.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              size="icon"
              variant="ghost"
              aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
              title={note.isPinned ? 'Unpin' : 'Pin'}
              className={cn(
                'h-7 w-7 rounded-lg',
                note.isPinned
                  ? 'text-[#f7dc6f] hover:text-[#f7dc6f]'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => pinMutation.mutate(note)}
            >
              {note.isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Edit note"
              title="Edit"
              className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
              onClick={() => openEdit(note)}
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Delete note"
              title="Delete"
              className="h-7 w-7 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setDeleteTarget(note)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {note.content ? (
          <p className="mt-2.5 flex-1 whitespace-pre-wrap break-words line-clamp-5 text-xs sm:text-[13px] leading-relaxed text-muted-foreground">
            {note.content}
          </p>
        ) : (
          <p className="mt-2.5 flex-1 text-xs italic text-muted-foreground/60">No content yet...</p>
        )}

        {(cat || task || (note.tags && note.tags.length > 0)) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            {cat && (
              <span
                className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
              >
                {cat.name}
              </span>
            )}
            {task && (
              <Badge variant="outline" className="max-w-[160px] gap-1 text-[10px]">
                <CheckSquare className="h-2.5 w-2.5 shrink-0 text-primary" />
                <span className="truncate">{task.title}</span>
              </Badge>
            )}
            {note.tags?.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-0.5 rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground dark:border-white/[0.08] dark:bg-white/[0.04]"
              >
                <Tag className="h-2.5 w-2.5" />
                {tag}
              </span>
            ))}
            {note.tags && note.tags.length > 3 && (
              <span className="text-[10px] text-muted-foreground">+{note.tags.length - 3}</span>
            )}
          </div>
        )}

        <div className="mt-3 border-t border-border/50 pt-2.5 text-[10px] font-mono text-muted-foreground/80 dark:border-white/[0.06]">
          Updated {formatUpdatedDate(note.updatedAt)}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notes"
        description="Capture ideas, study summaries, meeting takeaways, and quick thoughts."
        actions={
          <Button
            size="sm"
            onClick={openCreate}
            className="h-9 sm:h-8 w-full sm:w-auto rounded-full bg-gradient-to-r from-indigo-500 via-primary to-violet-500 px-3.5 text-xs font-semibold text-white shadow-md shadow-primary/25 hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            New Note
          </Button>
        }
      />

      {/* Compact KPI Strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <AuroraCard variant="purple" animate className="p-3 sm:p-4">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">Total Notes</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
            {stats.total}
          </p>
        </AuroraCard>
        <AuroraCard variant="orange" animate className="p-3 sm:p-4">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">Pinned</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
            {stats.pinned}
          </p>
        </AuroraCard>
        <AuroraCard variant="blue" animate className="p-3 sm:p-4">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">Tagged / Linked</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
            {stats.linked}
          </p>
        </AuroraCard>
      </div>

      {/* Filter Toolbar */}
      <div className="glow-card rounded-[22px] border border-border/70 bg-card/90 p-3 dark:bg-[#101014]">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
          <div className="relative col-span-2 min-w-0 sm:flex-1 sm:basis-60">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search notes, content, or tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-[165px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c._id} value={c._id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="inline-flex h-10 w-full sm:w-auto items-center rounded-xl border border-border/70 bg-muted/40 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setPinnedOnly(false)}
              className={cn(
                'flex-1 sm:flex-initial rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                !pinnedOnly
                  ? 'bg-foreground text-background dark:bg-white dark:text-[#111217] font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setPinnedOnly(true)}
              className={cn(
                'inline-flex flex-1 sm:flex-initial items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                pinnedOnly
                  ? 'bg-foreground text-background dark:bg-white dark:text-[#111217] font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Pin className="h-3 w-3" />
              Pinned
            </button>
          </div>
        </div>
      </div>

      {/* Notes Grid */}
      {isLoading ? (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 rounded-[22px]" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <EmptyState
          icon={<StickyNote className="h-5 w-5" />}
          title="No notes yet"
          description="Save quick thoughts, learning notes, project specs, or daily reflections."
          actionLabel="Create First Note"
          onAction={openCreate}
        />
      ) : (
        <div className="space-y-5">
          {pinnedNotes.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Pin className="h-3.5 w-3.5 text-[#f7dc6f]" />
                Pinned ({pinnedNotes.length})
              </h3>
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {pinnedNotes.map(renderNoteCard)}
              </div>
            </section>
          )}

          {regularNotes.length > 0 && (
            <section className="space-y-2.5">
              {pinnedNotes.length > 0 && (
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Others ({regularNotes.length})
                </h3>
              )}
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {regularNotes.map(renderNoteCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Create / Edit Note Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Note' : 'New Note'}</DialogTitle>
            <DialogDescription>
              Keep it standalone or optionally organize with tags, category, or a linked task.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="note-title">Title *</Label>
              <Input
                id="note-title"
                placeholder="e.g. React Optimization Checklist"
                {...form.register('title')}
              />
              {form.formState.errors.title && (
                <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-content">Content</Label>
              <Textarea
                id="note-content"
                rows={7}
                className="min-h-[170px] leading-relaxed"
                placeholder="Write your note here..."
                {...form.register('content')}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category (optional)</Label>
                <Select
                  value={form.watch('categoryId') || 'none'}
                  onValueChange={(v) => form.setValue('categoryId', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Category</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c._id} value={c._id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Linked Task (optional)</Label>
                <Select
                  value={form.watch('relatedTaskId') || 'none'}
                  onValueChange={(v) => form.setValue('relatedTaskId', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Linked Task</SelectItem>
                    {tasks.map((t) => (
                      <SelectItem key={t._id} value={t._id}>
                        {t.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-tags">Tags (comma-separated)</Label>
              <Input
                id="note-tags"
                placeholder="e.g. ideas, learning, meeting"
                {...form.register('tagsText')}
              />
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/25 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:bg-white/[0.03]">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-foreground/85">Accent Strip</p>
                <div className="flex items-center gap-2">
                  {ACCENT_OPTIONS.map((opt) => {
                    const selected = form.watch('color') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.label}
                        aria-label={`Set ${opt.label} accent`}
                        onClick={() => form.setValue('color', opt.id)}
                        className={cn(
                          'h-6 w-6 rounded-full transition-all',
                          opt.swatch,
                          selected
                            ? cn('scale-110 ring-2 ring-offset-2 ring-offset-background', opt.ring)
                            : 'opacity-70 hover:opacity-100'
                        )}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <Label htmlFor="note-pin" className="cursor-pointer">
                  Pin to top
                </Label>
                <Switch
                  id="note-pin"
                  checked={form.watch('isPinned')}
                  onCheckedChange={(checked) => form.setValue('isPinned', checked)}
                />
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
                {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Save Note'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete note?"
        description={`This will permanently delete "${deleteTarget?.title}".`}
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
