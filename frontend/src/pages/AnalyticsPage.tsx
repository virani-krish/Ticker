import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, CheckCircle2, Clock, Target, TrendingUp } from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import {
  CategoryDonutChart,
  DailyActivityBarChart,
  PlannedVsActualChart,
} from '@/components/charts/ProductivityCharts';
import { PageHeader } from '@/components/common/PageHeader';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatHumanDuration, getLocalDateIso } from '@/lib/utils';

type ReportTab = 'daily' | 'weekly' | 'monthly' | 'custom';

export function AnalyticsPage() {
  const today = getLocalDateIso();
  const weekAgo = getLocalDateIso(new Date(Date.now() - 6 * 86400000));

  const [tab, setTab] = useState<ReportTab>('weekly');
  const [startDate, setStartDate] = useState(weekAgo);
  const [endDate, setEndDate] = useState(today);

  const { data: report, isLoading } = useQuery({
    queryKey: ['analytics', tab, startDate, endDate],
    queryFn: () => {
      if (tab === 'daily') return analyticsApi.getDaily();
      if (tab === 'weekly') return analyticsApi.getWeekly();
      if (tab === 'monthly') return analyticsApi.getMonthly();
      return analyticsApi.getCustom(startDate, endDate);
    },
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Analytics & Reports"
        description="Deep insights across dynamic categories, tasks, planned vs actual time, and goals."
        actions={
          <Tabs value={tab} onValueChange={(v) => setTab(v as ReportTab)} className="w-full sm:w-auto">
            <TabsList className="grid w-full grid-cols-4 sm:inline-flex sm:w-auto">
              <TabsTrigger value="daily" className="text-xs">Daily</TabsTrigger>
              <TabsTrigger value="weekly" className="text-xs">Weekly</TabsTrigger>
              <TabsTrigger value="monthly" className="text-xs">Monthly</TabsTrigger>
              <TabsTrigger value="custom" className="text-xs">Custom</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />

      {tab === 'custom' && (
        <Card className="rounded-[22px]">
          <CardContent className="grid grid-cols-2 items-center gap-2 p-3 sm:flex sm:flex-wrap sm:gap-3">
            <span className="col-span-2 text-xs font-medium text-muted-foreground sm:col-span-1">Date Range:</span>
            <Input
              type="date"
              className="w-full sm:w-40"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <span className="hidden text-xs text-muted-foreground sm:inline">to</span>
            <Input
              type="date"
              className="w-full sm:w-40"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </CardContent>
        </Card>
      )}

      {isLoading || !report ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <AuroraCard variant="purple" animate className="p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
                <span className="truncate">Total Tracked Time</span>
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#d0b3ff]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
                {formatHumanDuration(report.totalSeconds)}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {report.totalSessions} session(s) · {report.startDate} → {report.endDate}
              </p>
            </AuroraCard>

            <AuroraCard variant="green" animate className="p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
                <span className="truncate">Daily Average</span>
                <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#86efac]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
                {report.dailyAverageHours} <span className="text-xs font-medium text-muted-foreground">hrs/d</span>
              </p>
              <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground">Session average</p>
            </AuroraCard>

            <AuroraCard variant="blue" animate className="p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
                <span className="truncate">Completed Tasks</span>
                <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#70d6ff]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
                {report.completedTasksCount}
              </p>
              <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground">Finished in range</p>
            </AuroraCard>

            <AuroraCard variant="orange" animate className="p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-muted-foreground">
                <span className="truncate">Goal Rate</span>
                <Target className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#f7dc6f]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
                {report.goalCompletionRate}%
              </p>
              <Progress
                value={report.goalCompletionRate}
                indicatorColor="#f7dc6f"
                className="mt-2 h-1.5"
              />
            </AuroraCard>
          </div>

          {/* Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-[22px]">
              <CardHeader>
                <CardTitle>Activity Trend</CardTitle>
                <CardDescription>Daily tracked hours across selected period</CardDescription>
              </CardHeader>
              <CardContent>
                <DailyActivityBarChart data={report.dailySeries} />
              </CardContent>
            </Card>

            <Card className="rounded-[22px]">
              <CardHeader>
                <CardTitle>Category Breakdown</CardTitle>
                <CardDescription>Dynamic categories from MongoDB</CardDescription>
              </CardHeader>
              <CardContent>
                <CategoryDonutChart data={report.categories} />
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-[22px]">
            <CardHeader>
              <CardTitle>Planned vs Actual Hours</CardTitle>
              <CardDescription>
                Scheduled/estimated effort compared against actual tracked sessions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PlannedVsActualChart data={report.dailySeries} />
            </CardContent>
          </Card>

          {/* Top Categories & Top Tasks */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-[22px]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  Most Time-Consuming Categories
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {report.topCategories.map((cat) => {
                  const share =
                    report.totalSeconds > 0
                      ? Math.round((cat.totalSeconds / report.totalSeconds) * 100)
                      : 0;
                  return (
                    <div key={cat.categoryId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          {cat.name}
                        </span>
                        <span className="text-muted-foreground">
                          {formatHumanDuration(cat.totalSeconds)} ({share}%)
                        </span>
                      </div>
                      <Progress value={share} indicatorColor={cat.color} className="h-1.5" />
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="rounded-[22px]">
              <CardHeader>
                <CardTitle>Most Time-Consuming Tasks</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {report.topTasks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No tasks tracked in this period.
                  </p>
                ) : (
                  report.topTasks.map((t) => (
                    <div
                      key={t.taskId}
                      className="glow-box flex items-center justify-between rounded-xl border border-border/60 bg-muted/30 px-3.5 py-2.5 text-xs dark:bg-white/[0.03]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate font-medium text-sm">{t.title}</p>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          {t.categoryName && (
                            <span
                              className="inline-flex items-center gap-1"
                              style={{ color: t.categoryColor }}
                            >
                              {t.categoryName}
                            </span>
                          )}
                          <span>· {t.sessionCount} session(s)</span>
                        </div>
                      </div>
                      <Badge variant="secondary">{formatHumanDuration(t.totalSeconds)}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
