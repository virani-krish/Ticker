import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  CheckSquare,
  Clock,
  FolderKanban,
  History,
  LayoutDashboard,
  Moon,
  PanelLeft,
  Play,
  Search,
  Settings,
  StickyNote,
  Sun,
  Target,
} from 'lucide-react';
import { tasksApi } from '@/api/tasks.api';
import { useTheme } from '@/context/ThemeContext';
import { useTimer } from '@/context/TimerContext';
import { cn, formatHumanDuration } from '@/lib/utils';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
  shortcut?: string;
}

export function CommandPalette({
  open,
  onOpenChange,
  onToggleSidebar,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleSidebar: () => void;
}) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { startTimer } = useTimer();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
    enabled: open,
    staleTime: 30000,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (path: string) => () => {
      navigate(path);
      onOpenChange(false);
    };

    const nav: CommandItem[] = [
      { id: 'nav-dash', group: 'Navigate', label: 'Dashboard', icon: LayoutDashboard, onSelect: go('/') },
      { id: 'nav-tasks', group: 'Navigate', label: 'Tasks', icon: CheckSquare, onSelect: go('/tasks') },
      { id: 'nav-cal', group: 'Navigate', label: 'Calendar', icon: Calendar, onSelect: go('/calendar') },
      { id: 'nav-time', group: 'Navigate', label: 'Time Tracker', icon: Clock, onSelect: go('/time-tracker') },
      { id: 'nav-cat', group: 'Navigate', label: 'Categories', icon: FolderKanban, onSelect: go('/categories') },
      { id: 'nav-goals', group: 'Navigate', label: 'Goals', icon: Target, onSelect: go('/goals') },
      { id: 'nav-notes', group: 'Navigate', label: 'Notes', icon: StickyNote, onSelect: go('/notes') },
      { id: 'nav-rem', group: 'Navigate', label: 'Reminders', icon: Bell, onSelect: go('/reminders') },
      { id: 'nav-hist', group: 'Navigate', label: 'Activity History', icon: History, onSelect: go('/history') },
      { id: 'nav-ana', group: 'Navigate', label: 'Analytics', icon: BarChart3, onSelect: go('/analytics') },
      { id: 'nav-set', group: 'Navigate', label: 'Settings', icon: Settings, onSelect: go('/settings') },
    ];

    const actions: CommandItem[] = [
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          onOpenChange(false);
        },
      },
      {
        id: 'act-sidebar',
        group: 'Actions',
        label: 'Toggle Sidebar',
        icon: PanelLeft,
        shortcut: 'Ctrl+B',
        onSelect: () => {
          onToggleSidebar();
          onOpenChange(false);
        },
      },
    ];

    const quickTasks: CommandItem[] = tasks
      .filter((t) => t.status !== 'Completed')
      .slice(0, 8)
      .map((t) => ({
        id: `task-${t._id}`,
        group: 'Start Timer on Task',
        label: t.title,
        subtitle: `${t.status} · ${formatHumanDuration(t.actualTimeSpent)}`,
        icon: Play,
        onSelect: () => {
          startTimer(t._id);
          onOpenChange(false);
        },
      }));

    return [...nav, ...actions, ...quickTasks];
  }, [navigate, onOpenChange, onToggleSidebar, startTimer, tasks, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.subtitle?.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const grouped = filtered.reduce<Record<string, CommandItem[]>>((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {});

  let flatCursor = 0;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-md"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="glass-panel w-full max-w-lg overflow-hidden rounded-2xl border bg-background/95 backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-border/60 px-4 py-3 dark:border-white/[0.08]">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault();
                filtered[activeIndex].onSelect();
              }
            }}
            placeholder="Search pages, commands, or start a task timer..."
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden rounded border border-border/80 bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block dark:border-white/[0.12] dark:bg-white/[0.05]">
            ESC
          </kbd>
        </div>

        <div className="sidebar-scroll max-h-[55vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No matching pages or tasks found.
            </p>
          ) : (
            Object.entries(grouped).map(([group, list]) => (
              <div key={group} className="mb-2 last:mb-0">
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {list.map((item) => {
                    const idx = flatCursor++;
                    const isActive = idx === activeIndex;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.onSelect}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                          isActive
                            ? 'bg-primary/15 text-foreground ring-1 ring-primary/30'
                            : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground dark:hover:bg-white/[0.06]'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={cn('h-4 w-4 shrink-0', isActive && 'text-primary')}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{item.label}</p>
                            {item.subtitle && (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>

                        {item.shortcut ? (
                          <kbd className="rounded border border-border/70 bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground dark:border-white/[0.12] dark:bg-white/[0.05]">
                            {item.shortcut}
                          </kbd>
                        ) : (
                          isActive && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/60 px-4 py-2 text-[10px] text-muted-foreground dark:border-white/[0.08]">
          <span>Use ↑ ↓ to navigate · Enter to select</span>
          <span className="font-mono">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
