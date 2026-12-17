import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  ListTodo,
  Target,
  TrendingUp,
} from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { CategoryStat, DailySeriesPoint, dashboardApi } from '@/api/dashboard.api';
import { sessionsApi } from '@/api/sessions.api';
import { tasksApi } from '@/api/tasks.api';
import { useAuth } from '@/context/AuthContext';
import { useTimer } from '@/context/TimerContext';
import { Category, Task, TimeSession } from '@/types';
import { CategoryIcon } from '@/components/common/CategoryIcon';
import {
  BentoIconLink,
  BentoMiniCalendar,
  CategoryBubbleCluster,
  FocusDotMatrix,
  FocusSplineChart,
  HatchedCapsuleBarChart,
} from '@/components/dashboard/BentoCharts';
import { QuickTrackBar } from '@/components/timer/QuickTrackBar';
import { TaskTimerControls } from '@/components/timer/TaskTimerControls';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatHumanDuration } from '@/lib/utils';

type TimeRange = 'today' | 'week' | 'month';
type ListTab = 'tasks' | 'goals' | 'alerts';

const BENTO_CARD_CLASS =
  'glow-card relative overflow-hidden rounded-[22px] border border-border/70 bg-card/90 p-4 sm:p-5 shadow-sm dark:bg-[#101014]';

const DAY_BUCKETS = [
  { label: '6am', startHour: 0, endHour: 8 },
  { label: '9am', startHour: 9, endHour: 11 },
  { label: '12pm', startHour: 12, endHour: 14 },
  { label: '3pm', startHour: 15, endHour: 17 },
  { label: '6pm', startHour: 18, endHour: 20 },
  { label: '9pm', startHour: 21, endHour: 22 },
  { label: 'Late', startHour: 23, endHour: 23 },
];

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function buildHourlySeriesForDay(
  dateIso: string,
  sessions: TimeSession[],
  tasks: Task[],
  liveSession: TimeSession | null,
  liveElapsedSeconds: number,
  isToday: boolean
): DailySeriesPoint[] {
  const buckets = DAY_BUCKETS.map((b) => ({
    label: b.label,
    actualSeconds: 0,
    plannedMinutes: 0,
    sessions: 0,
  }));

  const findBucket = (hour: number) => {
    const idx = DAY_BUCKETS.findIndex((b) => hour >= b.startHour && hour <= b.endHour);
    return idx >= 0 ? idx : 0;
  };

  sessions.forEach((s) => {
    const h = new Date(s.startTime).getHours();
    const bIdx = findBucket(h);
    buckets[bIdx].actualSeconds += s.duration || 0;
    buckets[bIdx].sessions += 1;
  });

  if (isToday && liveSession && liveElapsedSeconds > 0) {
    const h = new Date(liveSession.startTime).getHours();
    const bIdx = findBucket(h);
    buckets[bIdx].actualSeconds += liveElapsedSeconds;
    buckets[bIdx].sessions += 1;
  }

  tasks.forEach((t) => {
    let h = 12;
    if (t.scheduledStartTime) {
      const parsed = Number(t.scheduledStartTime.split(':')[0]);
      if (!Number.isNaN(parsed)) h = parsed;
    }
    const bIdx = findBucket(h);
    buckets[bIdx].plannedMinutes += t.estimatedDuration || 0;
  });

  return buckets.map((b) => ({
    date: `${dateIso}-${b.label}`,
    label: b.label,
    actualHours: Number((b.actualSeconds / 3600).toFixed(2)),
    plannedHours: Number((b.plannedMinutes / 60).toFixed(2)),
    actualSeconds: b.actualSeconds,
    plannedMinutes: b.plannedMinutes,
    sessions: b.sessions,
  }));
}

function groupMonthlyIntoWeeks(series: DailySeriesPoint[]): DailySeriesPoint[] {
  if (series.length <= 7) return series;
  const weeks: DailySeriesPoint[] = [];
  for (let i = 0; i < series.length; i += 7) {
    const slice = series.slice(i, i + 7);
    const actualSeconds = slice.reduce((acc, d) => acc + d.actualSeconds, 0);
    const plannedMinutes = slice.reduce((acc, d) => acc + d.plannedMinutes, 0);
    const sessions = slice.reduce((acc, d) => acc + d.sessions, 0);
    weeks.push({
      date: slice[0].date,
      label: `Wk ${weeks.length + 1}`,
      actualHours: Number((actualSeconds / 3600).toFixed(2)),
      plannedHours: Number((plannedMinutes / 60).toFixed(2)),
      actualSeconds,
      plannedMinutes,
      sessions,
    });
  }
  return weeks;
}

export function DashboardPage() {
  const { user } = useAuth();
  const { activeSession, elapsedSeconds } = useTimer();
  const [range, setRange] = useState<TimeRange>('week');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [listTab, setListTab] = useState<ListTab>('tasks');

  const todayIso = getTodayIso();
  const isSingleDayView = selectedDate !== null || range === 'today';
  const targetDayIso = selectedDate ?? todayIso;

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.getSummary,
    refetchInterval: 60000,
  });

  const { data: report } = useQuery({
    queryKey: ['dashboard', 'analytics', selectedDate ?? range],
    queryFn: () => {
      if (selectedDate) return analyticsApi.getCustom(selectedDate, selectedDate);
      if (range === 'today') return analyticsApi.getDaily();
      if (range === 'month') return analyticsApi.getMonthly();
      return analyticsApi.getWeekly();
    },
    staleTime: 30000,
  });

  const { data: monthlyReport } = useQuery({
    queryKey: ['dashboard', 'analytics', 'month-dates'],
    queryFn: analyticsApi.getMonthly,
    staleTime: 60000,
  });

  const { data: daySessions = [] } = useQuery({
    queryKey: ['dashboard', 'day-sessions', targetDayIso],
    queryFn: () => sessionsApi.listHistory({ startDate: targetDayIso, endDate: targetDayIso }),
    enabled: isSingleDayView,
    staleTime: 15000,
  });

  const { data: dayTasks = [] } = useQuery({
    queryKey: ['dashboard', 'day-tasks', targetDayIso],
    queryFn: () => tasksApi.list({ date: targetDayIso }),
    enabled: isSingleDayView,
    staleTime: 15000,
  });

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  const formattedDate = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const includesToday = selectedDate ? selectedDate === todayIso : true;
  const liveBonusSeconds = includesToday && activeSession ? elapsedSeconds : 0;

  const activeCategoryId = useMemo(() => {
    if (!activeSession) return null;
    return typeof activeSession.categoryId === 'string'
      ? activeSession.categoryId
      : activeSession.categoryId?._id ?? null;
  }, [activeSession]);

  const activeTaskId = useMemo(() => {
    if (!activeSession) return null;
    return typeof activeSession.taskId === 'string'
      ? activeSession.taskId
      : activeSession.taskId?._id ?? null;
  }, [activeSession]);

  const activeTotalSeconds = useMemo(() => {
    const base = report
      ? report.totalSeconds
      : data
        ? range === 'today'
          ? data.today.totalSeconds
          : data.weekly.totalSeconds
        : 0;
    return base + liveBonusSeconds;
  }, [report, data, range, liveBonusSeconds]);

  // Merge live running session into the active category so Category Mix & Focus Rhythm match live total
  const activeCategories = useMemo<CategoryStat[]>(() => {
    const baseList =
      report && report.categories.length > 0
        ? report.categories
        : data
          ? range === 'today'
            ? data.today.categories
            : data.weekly.categories
          : [];

    if (!liveBonusSeconds || !activeCategoryId) return baseList;

    let matched = false;
    const merged = baseList.map((cat) => {
      if (cat.categoryId === activeCategoryId) {
        matched = true;
        const nextSec = cat.totalSeconds + liveBonusSeconds;
        return {
          ...cat,
          totalSeconds: nextSec,
          hours: Number((nextSec / 3600).toFixed(2)),
        };
      }
      return cat;
    });

    if (!matched && activeSession && typeof activeSession.categoryId !== 'string') {
      const catObj = activeSession.categoryId;
      merged.push({
        categoryId: catObj._id,
        name: catObj.name,
        color: catObj.color,
        icon: catObj.icon,
        totalSeconds: liveBonusSeconds,
        hours: Number((liveBonusSeconds / 3600).toFixed(2)),
      });
    }

    return merged;
  }, [report, data, range, liveBonusSeconds, activeCategoryId, activeSession]);

  // Merge live running session into today's entry for Week/Month series
  const multiDaySeries = useMemo(() => {
    const raw =
      report && report.dailySeries.length > 0
        ? report.dailySeries
        : data?.weekly.dailySeries ?? [];

    if (!liveBonusSeconds) return raw;

    return raw.map((d) => {
      if (d.date !== todayIso) return d;
      const nextSec = d.actualSeconds + liveBonusSeconds;
      return {
        ...d,
        actualSeconds: nextSec,
        actualHours: Number((nextSec / 3600).toFixed(2)),
        sessions: d.sessions + 1,
      };
    });
  }, [report, data, liveBonusSeconds, todayIso]);

  const splineSeries = useMemo(() => {
    if (isSingleDayView) {
      return buildHourlySeriesForDay(
        targetDayIso,
        daySessions,
        dayTasks,
        activeSession,
        elapsedSeconds,
        targetDayIso === todayIso
      );
    }
    return multiDaySeries;
  }, [
    isSingleDayView,
    targetDayIso,
    daySessions,
    dayTasks,
    activeSession,
    elapsedSeconds,
    todayIso,
    multiDaySeries,
  ]);

  const barSeries = useMemo(() => {
    if (isSingleDayView) return splineSeries;
    if (range === 'month') return groupMonthlyIntoWeeks(splineSeries);
    return splineSeries;
  }, [isSingleDayView, range, splineSeries]);

  const activeDates = useMemo(() => {
    const dates = new Set<string>();
    (data?.weekly.dailySeries ?? []).forEach((d) => {
      if (d.actualSeconds > 0 || d.sessions > 0) dates.add(d.date);
    });
    (monthlyReport?.dailySeries ?? []).forEach((d) => {
      if (d.actualSeconds > 0 || d.sessions > 0) dates.add(d.date);
    });
    if (activeSession) dates.add(todayIso);
    return dates;
  }, [data, monthlyReport, activeSession, todayIso]);

  // Planned vs Actual & Streak KPIs
  const totalPlannedMinutes = useMemo(() => {
    return splineSeries.reduce((acc, d) => acc + (d.plannedMinutes || 0), 0);
  }, [splineSeries]);

  const totalPlannedSeconds = totalPlannedMinutes * 60;
  const planEfficiencyPct =
    totalPlannedSeconds > 0
      ? Math.min(100, Math.round((activeTotalSeconds / totalPlannedSeconds) * 100))
      : activeTotalSeconds > 0
        ? 100
        : 0;

  const activeDaysCount = useMemo(() => {
    const baseSeries = isSingleDayView ? data?.weekly.dailySeries ?? [] : multiDaySeries;
    const count = baseSeries.filter((d) => {
      if (d.date === todayIso && activeSession) return true;
      return d.actualSeconds > 0 || d.sessions > 0;
    }).length;
    return count;
  }, [isSingleDayView, data, multiDaySeries, todayIso, activeSession]);

  const dailyAvgSeconds = useMemo(() => {
    if (isSingleDayView) return activeTotalSeconds;
    const days = Math.max(1, multiDaySeries.length);
    return Math.round(activeTotalSeconds / days);
  }, [isSingleDayView, activeTotalSeconds, multiDaySeries]);

  // Top tasks merged with live running task seconds
  const topTrackedTasks = useMemo(() => {
    const base = report?.topTasks ?? [];
    const list = base.map((t) =>
      t.taskId === activeTaskId
        ? { ...t, totalSeconds: t.totalSeconds + liveBonusSeconds, sessionCount: t.sessionCount + 1 }
        : t
    );

    if (
      liveBonusSeconds > 0 &&
      activeTaskId &&
      activeSession &&
      typeof activeSession.taskId !== 'string' &&
      !list.some((t) => t.taskId === activeTaskId)
    ) {
      const t = activeSession.taskId as Task;
      const cat = typeof activeSession.categoryId !== 'string' ? activeSession.categoryId : null;
      list.unshift({
        taskId: t._id,
        title: t.title,
        status: t.status,
        estimatedDuration: t.estimatedDuration,
        categoryName: cat?.name,
        categoryColor: cat?.color,
        totalSeconds: (t.actualTimeSpent || 0) + liveBonusSeconds,
        sessionCount: 1,
      });
    }

    return [...list].sort((a, b) => b.totalSeconds - a.totalSeconds);
  }, [report, activeTaskId, liveBonusSeconds, activeSession]);

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-[20px]" />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-12">
          <Skeleton className="h-[360px] rounded-[22px] xl:col-span-7" />
          <Skeleton className="h-[360px] rounded-[22px] xl:col-span-5" />
        </div>
      </div>
    );
  }

  const sessionsCount =
    (report?.totalSessions ??
      (isSingleDayView
        ? daySessions.length
        : data.weekly.dailySeries.reduce((acc, d) => acc + d.sessions, 0))) +
    (includesToday && activeSession ? 1 : 0);

  const goalPct =
    selectedDate || range === 'today'
      ? (report?.goalCompletionRate ?? data.today.goalProgressPercentage)
      : (report?.goalCompletionRate ?? data.weekly.goalProgressPercentage);

  const outputDoneCount = isSingleDayView
    ? dayTasks.filter((t) => t.status === 'Completed').length
    : range === 'month'
      ? (report?.completedTasksCount ?? data.weekly.completedVsPending.completed)
      : data.weekly.completedVsPending.completed;

  const outputPendingCount = isSingleDayView
    ? dayTasks.filter((t) => t.status !== 'Completed').length
    : data.weekly.completedVsPending.pending;

  const outputTotalCount = isSingleDayView
    ? dayTasks.length
    : outputDoneCount + outputPendingCount;

  const displayedTasks = selectedDate ? dayTasks : data.today.tasks;

  const rangeLabel = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : range === 'today'
      ? 'Today'
      : range === 'week'
        ? 'This week'
        : 'This month';

  const handleSelectRange = (next: TimeRange) => {
    setSelectedDate(null);
    setRange(next);
  };

  const handleSelectCalendarDate = (iso: string) => {
    setSelectedDate((prev) => (prev === iso ? null : iso));
  };

  const renderRangePills = () => (
    <div className="inline-flex items-center rounded-full border border-border/70 bg-muted/40 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
      {(['today', 'week', 'month'] as TimeRange[]).map((r) => {
        const active = !selectedDate && range === r;
        return (
          <button
            key={r}
            type="button"
            onClick={() => handleSelectRange(r)}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium capitalize transition-all',
              active
                ? 'bg-foreground text-background shadow-sm dark:bg-white dark:text-[#111217] font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {r}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Greeting + Segmented Range Switcher */}
      <div className="glow-card flex flex-col gap-3 rounded-[22px] border border-border/70 bg-card/90 px-4 py-3 sm:px-5 sm:py-3.5 backdrop-blur-md dark:bg-[#101014]/95 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">
            {greeting}, {user?.name?.split(' ')[0]}
          </h2>
          <p className="text-xs text-muted-foreground">
            {selectedDate ? `Viewing ${rangeLabel}` : formattedDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {renderRangePills()}

          <Button size="sm" variant="outline" className="h-8 rounded-full text-xs" asChild>
            <Link to="/time-tracker">
              <Clock className="h-3.5 w-3.5" />
              {activeSession ? 'Tracker Live' : 'Open Tracker'}
            </Link>
          </Button>
        </div>
      </div>

      {/* 1-Click Quick Start / Quick Log Bar */}
      <QuickTrackBar tasks={data.today.tasks} compact />

      {/* Essential Productivity KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <AuroraCard variant="purple" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Tracked Focus</span>
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#d0b3ff]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
              {formatHumanDuration(activeTotalSeconds)}
            </p>
            {liveBonusSeconds > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Live
              </span>
            ) : (
              <span className="text-[10px] sm:text-[11px] text-muted-foreground">{rangeLabel}</span>
            )}
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground">
            {sessionsCount} session(s) · {rangeLabel}
          </p>
        </AuroraCard>

        <AuroraCard variant="orange" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Planned vs Actual</span>
            <Gauge className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#f7dc6f]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{planEfficiencyPct}%</p>
            <span className="text-[10px] sm:text-[11px] text-muted-foreground tabular-nums">
              {formatHumanDuration(activeTotalSeconds)} / {formatHumanDuration(totalPlannedSeconds)}
            </span>
          </div>
          <Progress value={planEfficiencyPct} indicatorColor="#f7dc6f" className="mt-2 h-1.5" />
        </AuroraCard>

        <AuroraCard variant="green" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Goal Progress</span>
            <Target className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#86efac]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{goalPct}%</p>
            <span className="text-[10px] sm:text-[11px] text-muted-foreground">
              {data.activeGoals.length} active
            </span>
          </div>
          <Progress value={goalPct} indicatorColor="#86efac" className="mt-2 h-1.5" />
        </AuroraCard>

        <AuroraCard variant="blue" animate className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
            <span className="truncate">Daily Avg & Streak</span>
            <Flame className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#70d6ff]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
              {formatHumanDuration(dailyAvgSeconds)}
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#70d6ff]/15 px-2 py-0.5 text-[10px] font-semibold text-[#70d6ff] tabular-nums">
              {activeDaysCount} day{activeDaysCount === 1 ? '' : 's'}
            </span>
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground">
            {outputDoneCount} done · {outputPendingCount} pending
          </p>
        </AuroraCard>
      </div>

      {/* Bento Row 1 */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Top-Left: Focus Time Spline + Mini Calendar */}
        <section className={cn(BENTO_CARD_CLASS, 'xl:col-span-7')}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-[#d0b3ff]/10 blur-3xl"
          />

          <div className="relative z-10 grid gap-5 lg:grid-cols-12">
            {/* Left Chart Area */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold tracking-tight">Focus Time</h3>
                <span className="text-[11px] font-medium text-muted-foreground">
                  <span className="mr-3 inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#d0b3ff]" />
                    Actual
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#f7dc6f]" />
                    Planned
                  </span>
                </span>
              </div>

              {/* Dual Hero KPI Row */}
              <div className="flex flex-wrap items-start gap-5 sm:gap-8">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                      {formatHumanDuration(activeTotalSeconds)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#86efac] px-2 py-0.5 text-[11px] font-bold text-[#0b2b18] tabular-nums">
                      <ArrowUpRight className="h-3 w-3" />
                      {goalPct}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{rangeLabel}</p>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                      {sessionsCount}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#86efac] px-2 py-0.5 text-[11px] font-bold text-[#0b2b18] tabular-nums">
                      <ArrowUpRight className="h-3 w-3" />
                      {outputDoneCount}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Focus sessions</p>
                </div>
              </div>

              <FocusSplineChart data={splineSeries} />
            </div>

            {/* Right Mini Calendar Area */}
            <div className="border-t border-border/60 pt-4 dark:border-white/[0.07] lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
              <BentoMiniCalendar
                activeDates={activeDates}
                totalSeconds={activeTotalSeconds}
                selectedDate={selectedDate}
                onSelectDate={handleSelectCalendarDate}
                onClearDate={() => setSelectedDate(null)}
                periodLabel={selectedDate ? `Logged · ${rangeLabel}` : `Total · ${rangeLabel}`}
              />
            </div>
          </div>
        </section>

        {/* Top-Right: Daily Output Stacked Bar Card */}
        <section className={cn(BENTO_CARD_CLASS, 'flex flex-col justify-between xl:col-span-5')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold tracking-tight">Daily Output</h3>
            {renderRangePills()}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-3xl font-bold tracking-tight tabular-nums">{outputTotalCount}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tasks · {rangeLabel}
              </p>
            </div>

            {/* Two Mini Stat Tiles */}
            <div className="flex items-center gap-2.5">
              <div className="glow-box rounded-2xl border border-border/70 bg-muted/40 px-3.5 py-2 dark:bg-white/[0.03]">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#d0b3ff]" />
                  <span>Done</span>
                </div>
                <p className="mt-0.5 text-lg font-bold tabular-nums">{outputDoneCount}</p>
              </div>

              <div className="glow-box rounded-2xl border border-border/70 bg-muted/40 px-3.5 py-2 dark:bg-white/[0.03]">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ListTodo className="h-3.5 w-3.5 text-[#f7dc6f]" />
                  <span>Pending</span>
                </div>
                <p className="mt-0.5 text-lg font-bold tabular-nums">{outputPendingCount}</p>
              </div>
            </div>
          </div>

          <HatchedCapsuleBarChart data={barSeries} />
        </section>
      </div>

      {/* Bento Row 2 */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
        {/* Bottom-Left: Active Tasks / Goals / Alerts List */}
        <section className={cn(BENTO_CARD_CLASS, 'flex flex-col xl:col-span-4')}>
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold tracking-tight">
              {listTab === 'tasks'
                ? selectedDate
                  ? `Tasks · ${rangeLabel}`
                  : 'Active Tasks'
                : listTab === 'goals'
                  ? 'Active Goals'
                  : 'Reminders'}
            </h3>

            <div className="inline-flex rounded-full border border-border/70 bg-muted/40 p-0.5 text-[11px] dark:border-white/[0.08] dark:bg-white/[0.04]">
              {(['tasks', 'goals', 'alerts'] as ListTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setListTab(tab)}
                  className={cn(
                    'rounded-full px-2.5 py-1 font-medium capitalize transition-all',
                    listTab === tab
                      ? 'bg-foreground text-background dark:bg-white dark:text-[#111217]'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-2.5">
            {listTab === 'tasks' &&
              (displayedTasks.length === 0 ? (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                  <p>
                    {selectedDate
                      ? `No tasks scheduled for ${rangeLabel}.`
                      : 'No tasks scheduled for today.'}
                  </p>
                  <Button size="sm" variant="outline" className="rounded-full" asChild>
                    <Link to="/tasks">Manage Tasks</Link>
                  </Button>
                </div>
              ) : (
                displayedTasks.slice(0, 4).map((task) => {
                  const cat =
                    typeof task.categoryId !== 'string' ? (task.categoryId as Category) : null;
                  const pillStyle =
                    task.priority === 'High'
                      ? 'bg-[#f7dc6f] text-[#111217]'
                      : task.priority === 'Medium'
                        ? 'bg-[#86efac] text-[#0b2b18]'
                        : 'bg-[#d0b3ff] text-[#111217]';

                  const displayTaskSeconds =
                    (task.actualTimeSpent || 0) +
                    (task._id === activeTaskId ? liveBonusSeconds : 0);

                  return (
                    <div
                      key={task._id}
                      className="glow-box flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-muted/35 p-2.5 dark:bg-white/[0.03]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: cat ? `${cat.color}22` : 'rgba(208,179,255,0.14)',
                            color: cat?.color ?? '#d0b3ff',
                          }}
                        >
                          <CategoryIcon name={cat?.icon || 'folder'} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{task.title}</p>
                          <div className="mt-1 flex items-center gap-2">
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none',
                                pillStyle
                              )}
                            >
                              {task.priority}
                            </span>
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              {formatHumanDuration(displayTaskSeconds)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <TaskTimerControls task={task} compact />
                    </div>
                  );
                })
              ))}

            {listTab === 'goals' &&
              (data.activeGoals.length === 0 ? (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                  <Target className="h-5 w-5 opacity-50" />
                  <p>No active goals right now.</p>
                  <Button size="sm" variant="outline" className="rounded-full" asChild>
                    <Link to="/goals">Create Goal</Link>
                  </Button>
                </div>
              ) : (
                data.activeGoals.slice(0, 4).map((goal) => {
                  const pct = goal.progress?.completionPercentage ?? 0;
                  const cat =
                    goal.categoryId && typeof goal.categoryId !== 'string'
                      ? (goal.categoryId as Category)
                      : null;
                  return (
                    <div
                      key={goal._id}
                      className="glow-box space-y-1.5 rounded-2xl border border-border/60 bg-muted/35 p-3 dark:bg-white/[0.03]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium">{goal.title}</p>
                        <Badge variant={pct >= 100 ? 'success' : 'secondary'}>{pct}%</Badge>
                      </div>
                      <Progress value={pct} indicatorColor={cat?.color} className="h-1.5" />
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>{goal.goalType}</span>
                        <span>
                          {goal.trackingMode === 'task'
                            ? goal.progress?.achieved
                              ? 'Task Completed'
                              : 'Linked Task'
                            : goal.status === 'Achieved' || goal.progress?.achieved
                              ? 'Completed'
                              : 'To-Do Goal'}
                        </span>
                      </div>
                    </div>
                  );
                })
              ))}

            {listTab === 'alerts' &&
              (data.upcomingReminders.length === 0 ? (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                  <Bell className="h-5 w-5 opacity-50" />
                  <p>No upcoming reminders.</p>
                  <Button size="sm" variant="outline" className="rounded-full" asChild>
                    <Link to="/reminders">Manage Reminders</Link>
                  </Button>
                </div>
              ) : (
                data.upcomingReminders.slice(0, 4).map((rem) => (
                  <div
                    key={rem._id}
                    className="glow-box flex items-center justify-between gap-2 rounded-2xl border border-border/60 bg-muted/35 p-3 dark:bg-white/[0.03]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Bell className="h-4 w-4 shrink-0 text-[#f7dc6f]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{rem.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {rem.date} at {rem.time}
                        </p>
                      </div>
                    </div>
                    {rem.recurrence !== 'None' && (
                      <Badge variant="outline" className="shrink-0">
                        {rem.recurrence}
                      </Badge>
                    )}
                  </div>
                ))
              ))}
          </div>
        </section>

        {/* Bottom-Middle: Category Mix Bubble Cluster */}
        <section className={cn(BENTO_CARD_CLASS, 'flex flex-col justify-between xl:col-span-3')}>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold tracking-tight">Category Mix</h3>
            <BentoIconLink to="/categories" title="Manage Categories" />
          </div>

          <CategoryBubbleCluster categories={activeCategories} />
        </section>

        {/* Bottom-Right: Focus Rhythm Dot Matrix + Category Breakdown */}
        <section className={cn(BENTO_CARD_CLASS, 'md:col-span-2 xl:col-span-5')}>
          <div className="grid h-full gap-5 sm:grid-cols-12">
            {/* Left Dot Matrix Visual */}
            <div className="flex flex-col justify-between gap-4 sm:col-span-6">
              <div>
                <h3 className="text-base font-semibold tracking-tight">Focus Rhythm</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Activity intensity pattern
                </p>
              </div>

              <FocusDotMatrix dailySeries={splineSeries} />

              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Idle</span>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-muted dark:bg-white/[0.08]" />
                  <span className="h-2 w-2 rounded-full bg-[#6351b5]" />
                  <span className="h-2 w-2 rounded-full bg-[#8e74e8]" />
                  <span className="h-2 w-2 rounded-full bg-[#d0b3ff]" />
                </div>
                <span>Peak</span>
              </div>
            </div>

            {/* Right Ranked Category List */}
            <div className="flex flex-col justify-between gap-3 border-t border-border/60 pt-4 dark:border-white/[0.07] sm:col-span-6 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums">
                    {formatHumanDuration(activeTotalSeconds)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tracked · {rangeLabel}
                  </p>
                </div>
                <Link
                  to="/analytics"
                  title="Full Analytics"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/40 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground dark:border-white/[0.08] dark:bg-white/[0.04]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="space-y-1.5">
                {activeCategories.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Start tracking to see category stats.
                  </p>
                ) : (
                  [...activeCategories]
                    .sort((a, b) => b.totalSeconds - a.totalSeconds)
                    .slice(0, 4)
                    .map((cat) => {
                      const share =
                        activeTotalSeconds > 0
                          ? Math.round((cat.totalSeconds / activeTotalSeconds) * 100)
                          : 0;
                      return (
                        <div
                          key={cat.categoryId}
                          className="glow-box flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/35 px-3 py-2 text-xs dark:bg-white/[0.03]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="truncate font-medium">{cat.name}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2 tabular-nums">
                            {share > 0 && (
                              <span className="text-[10px] text-muted-foreground">{share}%</span>
                            )}
                            <span className="font-semibold">
                              {formatHumanDuration(cat.totalSeconds)}
                            </span>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bento Row 3: Top Time-Consuming Tasks, Active Goals & Upcoming Reminders */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Top Tracked Tasks */}
        <section className={cn(BENTO_CARD_CLASS, 'lg:col-span-4')}>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#d0b3ff]" />
              <h3 className="text-base font-semibold tracking-tight">Top Tasks</h3>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Details
            </Link>
          </div>

          {topTrackedTasks.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No tracked task sessions in this period yet.
            </p>
          ) : (
            <div className="space-y-2">
              {topTrackedTasks.slice(0, 4).map((t) => {
                const share =
                  activeTotalSeconds > 0
                    ? Math.min(100, Math.round((t.totalSeconds / activeTotalSeconds) * 100))
                    : 0;
                return (
                  <div
                    key={t.taskId}
                    className="glow-box space-y-1.5 rounded-2xl border border-border/60 bg-muted/35 p-3 dark:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: t.categoryColor || '#d0b3ff' }}
                        />
                        <span className="truncate font-medium">{t.title}</span>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {formatHumanDuration(t.totalSeconds)}
                      </span>
                    </div>
                    <Progress
                      value={share}
                      indicatorColor={t.categoryColor || '#d0b3ff'}
                      className="h-1"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active Goals */}
        <section className={cn(BENTO_CARD_CLASS, 'lg:col-span-4')}>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[#86efac]" />
              <h3 className="text-base font-semibold tracking-tight">Active Goals</h3>
            </div>
            <Link
              to="/goals"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Manage
            </Link>
          </div>

          {data.activeGoals.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center text-xs text-muted-foreground">
              <p>No active goals for today or this week.</p>
              <Button size="sm" variant="outline" className="rounded-full" asChild>
                <Link to="/goals">Set a Goal</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.activeGoals.slice(0, 3).map((goal) => {
                const pct = goal.progress?.completionPercentage ?? 0;
                const cat =
                  goal.categoryId && typeof goal.categoryId !== 'string'
                    ? (goal.categoryId as Category)
                    : null;
                return (
                  <div
                    key={goal._id}
                    className="glow-box space-y-1.5 rounded-2xl border border-border/60 bg-muted/35 p-3 dark:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold">{goal.title}</p>
                      <Badge variant={pct >= 100 ? 'success' : 'secondary'}>{pct}%</Badge>
                    </div>
                    <Progress value={pct} indicatorColor={cat?.color || '#86efac'} className="h-1.5" />
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>{goal.goalType}</span>
                      <span>
                        {goal.trackingMode === 'task'
                          ? goal.progress?.achieved
                            ? 'Task Completed'
                            : 'Pending Task'
                          : goal.status === 'Achieved' || goal.progress?.achieved
                            ? 'Completed'
                            : 'To-Do Goal'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Reminders */}
        <section className={cn(BENTO_CARD_CLASS, 'lg:col-span-4')}>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#f7dc6f]" />
              <h3 className="text-base font-semibold tracking-tight">Upcoming Reminders</h3>
            </div>
            <Link
              to="/reminders"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Manage
            </Link>
          </div>

          {data.upcomingReminders.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center text-xs text-muted-foreground">
              <p>No upcoming reminders scheduled.</p>
              <Button size="sm" variant="outline" className="rounded-full" asChild>
                <Link to="/reminders">Add Reminder</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {data.upcomingReminders.slice(0, 4).map((rem) => (
                <div
                  key={rem._id}
                  className="glow-box flex items-center justify-between gap-2 rounded-2xl border border-border/60 bg-muted/35 p-3 dark:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{rem.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {rem.date} at {rem.time}
                    </p>
                  </div>
                  {rem.recurrence !== 'None' && (
                    <Badge variant="outline" className="shrink-0">
                      {rem.recurrence}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
