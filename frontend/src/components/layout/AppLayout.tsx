import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Calendar,
  CheckSquare,
  Clock,
  FolderKanban,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  StickyNote,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { CommandPalette } from '@/components/common/CommandPalette';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/tasks', label: 'Tasks', icon: CheckSquare },
      { to: '/calendar', label: 'Calendar', icon: Calendar },
      { to: '/time-tracker', label: 'Time Tracker', icon: Clock },
    ],
  },
  {
    label: 'Organize',
    items: [
      { to: '/categories', label: 'Categories', icon: FolderKanban },
      { to: '/goals', label: 'Goals', icon: Target },
      { to: '/notes', label: 'Notes', icon: StickyNote },
      { to: '/reminders', label: 'Reminders', icon: Bell },
      { to: '/history', label: 'Activity History', icon: History },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

function getInitials(name?: string | null): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function AppLayout({
  activeTimerBanner,
  notificationBell,
}: {
  activeTimerBanner?: React.ReactNode;
  notificationBell?: React.ReactNode;
}) {
  const { user, logout, updateSettings } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [tooltip, setTooltip] = useState<{ label: string; top: number } | null>(null);
  const location = useLocation();

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar-collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      setTooltip(null);
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    try {
      await updateSettings({ theme: next });
    } catch {
      // Theme still persisted locally in DOM
    }
  };

  const currentNav = ALL_NAV_ITEMS.find((n) => n.to === location.pathname);
  const initials = getInitials(user?.name);

  const renderSidebar = (isCollapsed: boolean, isMobile = false) => (
    <div
      className={cn(
        'relative flex h-full flex-col overflow-hidden bg-card/95 backdrop-blur-xl dark:bg-[#0d0e12]',
        !isMobile && 'glow-card rounded-2xl border border-border/70 dark:border-white/[0.08]'
      )}
    >
      {/* Brand Header */}
      <div
        className={cn(
          'relative z-10 flex h-14 shrink-0 items-center border-b border-border/60 transition-all duration-300 dark:border-white/[0.07]',
          isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3.5'
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-foreground text-[11px] font-bold tracking-tight text-background shadow-sm dark:border-white/[0.14] dark:bg-gradient-to-b dark:from-white/[0.14] dark:to-white/[0.04] dark:text-white">
          OS
        </div>

        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[13.5px] font-semibold tracking-tight text-foreground">
                Productivity OS
              </p>
            </div>
            <p className="truncate text-[11px] text-muted-foreground">Personal Workspace</p>
          </div>
        )}
      </div>

      {/* Quick Search / Command Trigger */}
      <div className={cn('relative z-10 shrink-0 px-2.5 pt-3', isCollapsed && 'px-2')}>
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setPaletteOpen(true);
          }}
          title="Quick search (Ctrl+K)"
          aria-label="Open quick search"
          className={cn(
            'flex w-full items-center rounded-xl border border-border/70 bg-muted/40 text-xs text-muted-foreground transition-colors hover:border-border hover:bg-muted/70 hover:text-foreground dark:border-white/[0.07] dark:bg-white/[0.03] dark:hover:border-white/[0.14] dark:hover:bg-white/[0.05] dark:hover:text-zinc-200',
            isCollapsed ? 'mx-auto h-9 w-9 justify-center' : 'h-[34px] justify-between gap-2 px-2.5'
          )}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="h-3.5 w-3.5 shrink-0" />
            {!isCollapsed && <span className="truncate">Search...</span>}
          </span>
          {!isCollapsed && (
            <kbd className="rounded border border-border/70 bg-background/70 px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground dark:border-white/[0.1] dark:bg-white/[0.04]">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="sidebar-scroll relative z-10 flex-1 overflow-y-auto px-2.5 py-2.5">
        {NAV_GROUPS.map((group, groupIdx) => (
          <div key={group.label} className={cn('space-y-0.5', groupIdx > 0 && 'mt-4')}>
            {isCollapsed ? (
              groupIdx > 0 && (
                <div className="mx-auto my-2.5 h-px w-6 bg-border/60 dark:bg-white/[0.07]" />
              )
            ) : (
              <p className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground/65">
                {group.label}
              </p>
            )}

            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => {
                    setMobileOpen(false);
                    setTooltip(null);
                  }}
                  onMouseEnter={(e) => {
                    if (!isCollapsed) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setTooltip({ label: item.label, top: rect.top + rect.height / 2 });
                  }}
                  onMouseLeave={() => {
                    if (isCollapsed) setTooltip(null);
                  }}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center rounded-lg text-[13px] font-medium transition-colors duration-150',
                      isCollapsed ? 'mx-auto h-9 w-9 justify-center' : 'h-[34px] gap-2.5 px-2.5',
                      isActive
                        ? 'bg-foreground/[0.07] text-foreground ring-1 ring-inset ring-border/80 dark:bg-white/[0.08] dark:text-white dark:ring-white/[0.1]'
                        : 'text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {/* Crisp Linear-style left active indicator */}
                      {isActive && !isCollapsed && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_10px_hsl(var(--primary)/0.75)] dark:bg-[#c4b5fd] dark:shadow-[0_0_10px_rgba(196,181,253,0.75)]"
                        />
                      )}
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0 transition-colors duration-150',
                          isActive
                            ? 'text-primary dark:text-[#c4b5fd]'
                            : 'text-muted-foreground group-hover:text-foreground dark:text-zinc-400 dark:group-hover:text-zinc-200'
                        )}
                      />
                      {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Clean Minimal Profile Footer */}
      <div className="relative z-10 shrink-0 border-t border-border/60 p-2.5 dark:border-white/[0.07]">
        <div
          className={cn(
            'flex items-center rounded-xl transition-colors duration-150 hover:bg-foreground/[0.04] dark:hover:bg-white/[0.04]',
            isCollapsed ? 'flex-col gap-1.5 py-1.5' : 'justify-between gap-2 px-2 py-1.5'
          )}
        >
          <div
            className={cn(
              'flex items-center min-w-0',
              isCollapsed ? 'justify-center' : 'gap-2.5 flex-1'
            )}
            title={isCollapsed ? `${user?.name || 'User'} (${user?.email || ''})` : undefined}
          >
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-muted text-[11px] font-semibold text-foreground dark:border-white/[0.14] dark:bg-white/[0.08] dark:text-zinc-100">
              {initials}
              <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-background bg-emerald-400 dark:border-[#0d0e12]" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium leading-tight text-foreground">
                  {user?.name}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
              </div>
            )}
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => logout()}
            title="Log out"
            aria-label="Log out"
            className="h-7 w-7 shrink-0 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-background lg:gap-3 lg:px-3">
      {/* Desktop Floating Inset Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 lg:sticky lg:top-3 lg:block lg:h-[calc(100vh-1.5rem)] lg:self-start transition-[width] duration-300 ease-out',
          collapsed ? 'w-[68px]' : 'w-[238px]'
        )}
      >
        {renderSidebar(collapsed, false)}
      </aside>

      {/* Collapsed Rail Floating Tooltip */}
      {collapsed && tooltip && (
        <div
          role="tooltip"
          style={{ top: tooltip.top }}
          className="pointer-events-none fixed left-[88px] z-50 hidden -translate-y-1/2 items-center rounded-lg border border-border/80 bg-popover/95 px-2.5 py-1.5 text-xs font-medium text-popover-foreground shadow-xl backdrop-blur-md lg:flex"
        >
          {tooltip.label}
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="safe-top safe-bottom relative z-10 h-full w-64 border-r border-border/60 bg-card shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-3.5 z-20 rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebar(false, true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <div className="safe-top sticky top-0 z-30 bg-background/85 backdrop-blur-md lg:pt-3 lg:pb-1">
          <header className="glow-card flex h-14 items-center justify-between gap-3 border-b border-border/60 px-4 lg:rounded-2xl lg:border lg:border-border/70 lg:bg-card/75 lg:px-5 lg:shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Tablet menu trigger (phones use bottom nav More) */}
              <Button
                variant="ghost"
                size="icon"
                className="hidden sm:inline-flex lg:hidden h-8 w-8"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </Button>

              {/* Desktop sidebar collapse/expand trigger */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleCollapsed}
                title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden lg:inline-flex h-8 w-8 rounded-lg border border-border/50 bg-background/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </Button>

              <h1 className="truncate text-sm font-semibold sm:text-base">
                {currentNav?.label || 'My Productivity OS'}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {activeTimerBanner}

              {/* Mobile Command Palette Trigger */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setPaletteOpen(true)}
                title="Search & commands"
                aria-label="Search and commands"
                className="md:hidden h-8 w-8 rounded-lg border border-border/50 bg-background/50 hover:border-primary/40 dark:border-white/[0.08] dark:bg-white/[0.03]"
              >
                <Search className="h-4 w-4" />
              </Button>

              {/* Tablet Command Palette Trigger (desktop uses sidebar search) */}
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="glow-box hidden md:inline-flex lg:hidden h-8 items-center gap-2 rounded-lg border border-border/60 bg-background/50 px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground dark:bg-white/[0.03]"
                title="Quick search & commands (Ctrl+K)"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="pr-1">Search...</span>
                <kbd className="rounded border border-border/70 bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] leading-none dark:border-white/[0.12] dark:bg-white/[0.06]">
                  Ctrl K
                </kbd>
              </button>

              {notificationBell}
              <Button
                variant="ghost"
                size="icon"
                onClick={handleToggleTheme}
                title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="h-8 w-8 rounded-lg border border-border/50 bg-background/50 hover:border-primary/40 dark:border-white/[0.08] dark:bg-white/[0.03]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            </div>
          </header>
        </div>

        <main className="flex-1 min-w-0 p-3 pb-24 sm:p-4 sm:pb-24 lg:px-2 lg:py-4 lg:pb-4">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/90 backdrop-blur-xl lg:hidden dark:border-white/[0.08] dark:bg-[#0b0b0f]/92"
      >
        <div className="grid grid-cols-5 items-center px-1.5 py-1.5">
          {[
            { to: '/', label: 'Home', icon: LayoutDashboard },
            { to: '/tasks', label: 'Tasks', icon: CheckSquare },
            { to: '/time-tracker', label: 'Timer', icon: Clock },
            { to: '/calendar', label: 'Calendar', icon: Calendar },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition-colors',
                    isActive
                      ? 'text-primary'
                      : 'text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-7 w-10 items-center justify-center rounded-full transition-colors',
                        isActive && 'bg-primary/15'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            aria-label="More menu"
          >
            <span className="flex h-7 w-10 items-center justify-center rounded-full">
              <Menu className="h-4 w-4" />
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onToggleSidebar={toggleCollapsed}
      />
    </div>
  );
}
