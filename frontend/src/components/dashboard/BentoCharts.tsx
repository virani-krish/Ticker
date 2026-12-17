import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BarChart2, ChevronLeft, ChevronRight, PieChart } from 'lucide-react';
import { CategoryStat, DailySeriesPoint } from '@/api/dashboard.api';
import { cn, formatHumanDuration } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/* 1. Spline + Vertical Curtain Chart (Revenue-inspired Focus Time chart)      */
/* -------------------------------------------------------------------------- */

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function formatCompactHours(hours: number): string {
  if (hours <= 0) return '0m';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded}h`;
}

export function FocusSplineChart({ data }: { data: DailySeriesPoint[] }) {
  const safeData = useMemo<DailySeriesPoint[]>(() => {
    if (data && data.length > 0) return data;
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => ({
      date: `day-${i}`,
      label,
      actualHours: 0,
      plannedHours: 0,
      actualSeconds: 0,
      plannedMinutes: 0,
      sessions: 0,
    }));
  }, [data]);

  const defaultIdx = useMemo(() => {
    let best = 0;
    safeData.forEach((d, idx) => {
      if (d.actualHours >= safeData[best].actualHours) best = idx;
    });
    return best;
  }, [safeData]);

  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const selectedIdx =
    activeIdx !== null && activeIdx < safeData.length ? activeIdx : defaultIdx;

  const width = 520;
  const height = 210;
  const padL = 30;
  const padR = 16;
  const padT = 36;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = useMemo(() => {
    const peak = Math.max(
      0,
      ...safeData.map((d) => Math.max(d.actualHours, d.plannedHours))
    );
    if (peak <= 0) return 1;
    if (peak < 1) return Number(Math.max(0.25, peak * 1.25).toFixed(2));
    return Math.ceil(peak);
  }, [safeData]);

  const stepX = safeData.length > 1 ? plotW / (safeData.length - 1) : plotW / 2;

  const actualPts = safeData.map((d, i) => ({
    x: safeData.length > 1 ? padL + i * stepX : padL + plotW / 2,
    y: padT + plotH - (d.actualHours / maxVal) * plotH,
  }));

  const plannedPts = safeData.map((d, i) => ({
    x: safeData.length > 1 ? padL + i * stepX : padL + plotW / 2,
    y: padT + plotH - (d.plannedHours / maxVal) * plotH,
  }));

  const actualPath = buildSmoothPath(actualPts);
  const plannedPath = buildSmoothPath(plannedPts);
  const areaPath =
    actualPts.length > 0
      ? `${actualPath} L ${actualPts[actualPts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${actualPts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const activePoint = actualPts[selectedIdx] ?? { x: padL, y: padT + plotH };
  const activeDatum = safeData[selectedIdx];
  const yTicks = [0, Math.round((maxVal / 2) * 10) / 10, maxVal];

  // Pick up to 7 evenly spaced x-axis labels if monthly has 30 days
  const labelIndices = useMemo(() => {
    if (safeData.length <= 8) return new Set(safeData.map((_, i) => i));
    const indices = new Set<number>();
    const stride = Math.ceil(safeData.length / 7);
    for (let i = 0; i < safeData.length; i += stride) indices.add(i);
    indices.add(safeData.length - 1);
    return indices;
  }, [safeData]);

  return (
    <div className="relative w-full select-none">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[205px] w-full overflow-visible">
        <defs>
          {/* Vertical dotted/striped curtain pattern */}
          <pattern id="bentoCurtain" width="5" height="6" patternUnits="userSpaceOnUse">
            <line
              x1="2.5"
              y1="0"
              x2="2.5"
              y2="6"
              stroke="rgba(208, 179, 255, 0.28)"
              strokeWidth="1"
            />
          </pattern>
          <linearGradient id="bentoCurtainFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="white" stopOpacity="0.95" />
            <stop offset="100%" stopColor="white" stopOpacity="0.06" />
          </linearGradient>
          <mask id="bentoCurtainMask">
            <rect x="0" y="0" width={width} height={height} fill="url(#bentoCurtainFade)" />
          </mask>
        </defs>

        {/* Subtle horizontal Y gridlines + labels */}
        {yTicks.map((tick) => {
          const y = padT + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.07}
                strokeDasharray="3 4"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-muted-foreground text-[10px] tabular-nums"
              >
                {tick === 0 ? '0' : formatCompactHours(tick)}
              </text>
            </g>
          );
        })}

        {/* Vertical curtain fill beneath actual curve */}
        {areaPath && (
          <path d={areaPath} fill="url(#bentoCurtain)" mask="url(#bentoCurtainMask)" />
        )}

        {/* Planned hours butter-yellow spline */}
        {plannedPath && (
          <path
            d={plannedPath}
            fill="none"
            stroke="#f7dc6f"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity={0.9}
          />
        )}

        {/* Actual hours lavender spline */}
        {actualPath && (
          <path
            d={actualPath}
            fill="none"
            stroke="#d0b3ff"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )}

        {/* Active vertical guide */}
        <line
          x1={activePoint.x}
          y1={padT - 8}
          x2={activePoint.x}
          y2={padT + plotH}
          stroke="currentColor"
          strokeOpacity={0.25}
          strokeDasharray="4 4"
        />

        {/* Active glow dot on actual curve */}
        <circle
          cx={activePoint.x}
          cy={activePoint.y}
          r="7"
          fill="#d0b3ff"
          fillOpacity={0.25}
        />
        <circle
          cx={activePoint.x}
          cy={activePoint.y}
          r="3.8"
          fill="#ffffff"
          stroke="#d0b3ff"
          strokeWidth="2"
        />

        {/* Floating Dual Callout Pill Badges */}
        {activeDatum && (
          <g
            transform={`translate(${Math.min(Math.max(activePoint.x, 82), width - 92)}, 12)`}
          >
            <rect
              x="-72"
              y="-10"
              width="66"
              height="22"
              rx="11"
              className="fill-popover stroke-border"
              strokeWidth="1"
            />
            <circle cx="-57" cy="1" r="2.8" fill="#d0b3ff" />
            <text
              x="-49"
              y="4.5"
              className="fill-foreground text-[10.5px] font-semibold tabular-nums"
            >
              {formatCompactHours(activeDatum.actualHours)}
            </text>

            <rect
              x="2"
              y="-10"
              width="66"
              height="22"
              rx="11"
              className="fill-popover stroke-border"
              strokeWidth="1"
            />
            <circle cx="17" cy="1" r="2.8" fill="#f7dc6f" />
            <text
              x="25"
              y="4.5"
              className="fill-foreground text-[10.5px] font-semibold tabular-nums"
            >
              {formatCompactHours(activeDatum.plannedHours)}
            </text>
          </g>
        )}

        {/* X-Axis Labels + Active Day Ring */}
        {safeData.map((d, i) => {
          const x = actualPts[i]?.x ?? padL;
          const isSel = i === selectedIdx;
          if (!labelIndices.has(i) && !isSel) return null;
          return (
            <g key={d.date + i} transform={`translate(${x}, ${height - 10})`}>
              {isSel && (
                <rect
                  x="-15"
                  y="-11"
                  width="30"
                  height="18"
                  rx="9"
                  fill="rgba(208, 179, 255, 0.16)"
                  stroke="rgba(208, 179, 255, 0.45)"
                  strokeWidth="1"
                />
              )}
              <text
                textAnchor="middle"
                y="1"
                className={cn(
                  'text-[10px] tabular-nums',
                  isSel ? 'fill-foreground font-semibold' : 'fill-muted-foreground'
                )}
              >
                {d.label.length <= 4 ? d.label : d.label.slice(0, 3)}
              </text>
            </g>
          );
        })}

        {/* Invisible interactive hover zones */}
        {safeData.map((d, i) => {
          const x = actualPts[i]?.x ?? padL;
          const colW = safeData.length > 1 ? stepX : plotW;
          return (
            <rect
              key={`hit-${d.date}-${i}`}
              x={x - colW / 2}
              y={padT - 10}
              width={colW}
              height={plotH + 34}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(i)}
              onClick={() => setActiveIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Mini Month Calendar Widget (Fitonist July-style calendar block)         */
/* -------------------------------------------------------------------------- */

function toLocalIso(dt: Date): string {
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function BentoMiniCalendar({
  activeDates,
  totalSeconds,
  selectedDate,
  onSelectDate,
  onClearDate,
  periodLabel,
}: {
  activeDates: Set<string>;
  totalSeconds: number;
  selectedDate: string | null;
  onSelectDate: (iso: string) => void;
  onClearDate?: () => void;
  periodLabel: string;
}) {
  const now = new Date();
  const todayIso = toLocalIso(now);
  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  );

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  const monthLabel = viewMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: { day: number; iso: string; currentMonth: boolean }[] = [];
  for (let i = 0; i < firstDayOffset; i++) {
    const prevDate = new Date(year, month, -firstDayOffset + i + 1);
    cells.push({
      day: prevDate.getDate(),
      iso: toLocalIso(prevDate),
      currentMonth: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    cells.push({ day: d, iso: toLocalIso(dt), currentMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const nextIdx = cells.length - firstDayOffset - daysInMonth + 1;
    const dt = new Date(year, month + 1, nextIdx);
    cells.push({
      day: dt.getDate(),
      iso: toLocalIso(dt),
      currentMonth: false,
    });
  }

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 px-2 py-1 text-xs font-medium dark:border-white/[0.08] dark:bg-white/[0.04]">
          <button
            type="button"
            onClick={() => setViewMonth(new Date(year, month - 1, 1))}
            aria-label="Previous month"
            className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="px-1">{monthLabel}</span>
          <button
            type="button"
            onClick={() => setViewMonth(new Date(year, month + 1, 1))}
            aria-label="Next month"
            className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <Link
          to="/calendar"
          title="Open Calendar"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-muted/40 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground dark:border-white/[0.08] dark:bg-white/[0.04]"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Circular 7-col Clickable Calendar Grid */}
      <div className="grid grid-cols-7 gap-y-1.5 text-center">
        {cells.map((cell, idx) => {
          const isToday = cell.iso === todayIso;
          const isSelected = selectedDate === cell.iso;
          const hasActivity = activeDates.has(cell.iso);

          return (
            <div key={`${cell.iso}-${idx}`} className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  if (!cell.currentMonth) {
                    const [y, m] = cell.iso.split('-').map(Number);
                    setViewMonth(new Date(y, m - 1, 1));
                  }
                  onSelectDate(cell.iso);
                }}
                title={cell.iso}
                className={cn(
                  'relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[11px] tabular-nums transition-all focus:outline-none',
                  !cell.currentMonth && !isSelected && 'text-muted-foreground/35 hover:bg-accent/40',
                  cell.currentMonth &&
                    !isSelected &&
                    !isToday &&
                    !hasActivity &&
                    'text-muted-foreground hover:bg-accent/70 hover:text-foreground',
                  cell.currentMonth &&
                    hasActivity &&
                    !isSelected &&
                    !isToday &&
                    'bg-[#d0b3ff]/35 font-semibold text-foreground hover:bg-[#d0b3ff]/55',
                  isToday &&
                    !isSelected &&
                    'bg-[#d0b3ff]/25 font-bold text-foreground ring-1 ring-[#d0b3ff]/70 hover:bg-[#d0b3ff]/45',
                  isSelected &&
                    'bg-[#d0b3ff] font-bold text-[#111217] ring-2 ring-white/80 shadow-[0_0_16px_rgba(208,179,255,0.6)]'
                )}
              >
                {cell.day}
                {hasActivity && !isSelected && (
                  <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-[#f7dc6f]" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Summary Pill */}
      <div className="glow-box flex items-center justify-between gap-2 rounded-2xl border border-border/70 bg-muted/40 px-4 py-2.5 dark:bg-white/[0.03]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {periodLabel}
            </p>
            {selectedDate && onClearDate && (
              <button
                type="button"
                onClick={onClearDate}
                className="text-[10px] font-semibold text-primary hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <p className="text-xl font-bold tracking-tight tabular-nums">
            {formatHumanDuration(totalSeconds)}
          </p>
        </div>
        <Link
          to="/analytics"
          title="View Analytics"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-background/60 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground dark:border-white/[0.08]"
        >
          <BarChart2 className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Stacked Hatched + Capsule Bar Chart (Installs-inspired Output chart)    */
/* -------------------------------------------------------------------------- */

export function HatchedCapsuleBarChart({ data }: { data: DailySeriesPoint[] }) {
  const safeData = useMemo<DailySeriesPoint[]>(() => {
    if (data && data.length > 0) return data.slice(-7);
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => ({
      date: `bar-${i}`,
      label,
      actualHours: 0,
      plannedHours: 0,
      actualSeconds: 0,
      plannedMinutes: 0,
      sessions: 0,
    }));
  }, [data]);

  const peakIdx = useMemo(() => {
    let best = safeData.length - 1;
    safeData.forEach((d, idx) => {
      const total = d.actualHours + d.plannedHours;
      const bestTotal = safeData[best].actualHours + safeData[best].plannedHours;
      if (total >= bestTotal) best = idx;
    });
    return best;
  }, [safeData]);

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : peakIdx;

  const maxTotal = useMemo(() => {
    const peak = Math.max(0.25, ...safeData.map((d) => d.actualHours + d.plannedHours));
    return peak;
  }, [safeData]);

  return (
    <div
      className="grid items-end gap-2 pt-3"
      style={{ gridTemplateColumns: `repeat(${Math.max(safeData.length, 1)}, minmax(0, 1fr))` }}
    >
      {safeData.map((d, idx) => {
        const isActive = idx === activeIdx;
        const actualPct = d.actualHours > 0
          ? Math.max(24, Math.round((d.actualHours / maxTotal) * 70))
          : 18;
        const plannedPct = d.plannedHours > 0
          ? Math.max(22, Math.round((d.plannedHours / maxTotal) * 55))
          : 16;

        return (
          <button
            key={d.date + idx}
            type="button"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => setHoveredIdx(idx)}
            title={`${d.label}: ${formatCompactHours(d.actualHours)} tracked · ${formatCompactHours(d.plannedHours)} planned`}
            className="group flex flex-col items-center gap-2 focus:outline-none"
          >
            <div className="flex h-40 w-full flex-col justify-end gap-1">
              {/* Top Capsule: Actual Tracked */}
              <div
                style={{ height: `${Math.min(62, actualPct)}%` }}
                className={cn(
                  'relative flex w-full items-start justify-center rounded-xl p-1 transition-all duration-300',
                  isActive
                    ? 'bg-[#d0b3ff] text-[#111217] shadow-[0_6px_20px_-4px_rgba(208,179,255,0.45)]'
                    : d.actualHours > 0
                      ? 'bg-[#d0b3ff]/45 text-foreground hover:bg-[#d0b3ff]/65'
                      : 'bg-muted/70 text-muted-foreground hover:bg-muted dark:bg-[#24252c] dark:hover:bg-[#2e3039]'
                )}
              >
                {isActive ? (
                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#111217] shadow-sm tabular-nums">
                    {formatCompactHours(d.actualHours)}
                  </span>
                ) : (
                  <span className="mt-1 h-0.5 w-3 rounded-full bg-current opacity-30" />
                )}
              </div>

              {/* Bottom Capsule: Planned / Target */}
              <div
                style={{
                  height: `${Math.min(44, plannedPct)}%`,
                  backgroundImage: isActive
                    ? undefined
                    : 'repeating-linear-gradient(-45deg, rgba(160,165,180,0.22) 0px, rgba(160,165,180,0.22) 1.5px, transparent 1.5px, transparent 6px)',
                }}
                className={cn(
                  'relative flex w-full items-start justify-center rounded-xl border p-1 transition-all duration-300',
                  isActive
                    ? 'border-[#f7dc6f] bg-[#f7dc6f] text-[#111217] shadow-[0_4px_14px_-4px_rgba(247,220,111,0.45)]'
                    : 'border-border/50 bg-transparent dark:border-white/[0.08]'
                )}
              >
                {isActive && (
                  <span className="rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#111217] tabular-nums">
                    {formatCompactHours(d.plannedHours)}
                  </span>
                )}
              </div>
            </div>

            <span
              className={cn(
                'text-[11px] font-medium transition-colors',
                isActive ? 'text-foreground font-semibold' : 'text-muted-foreground'
              )}
            >
              {d.label.length <= 4 ? d.label : d.label.slice(0, 3)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Overlapping Bubble Cluster Chart (Age-range-inspired Category Mix)      */
/* -------------------------------------------------------------------------- */

const BUBBLE_PALETTE = [
  { bg: 'bg-[#d0b3ff]', text: 'text-[#111217]' },
  { bg: 'bg-[#f7dc6f]', text: 'text-[#111217]' },
  { bg: 'bg-[#70d6ff]', text: 'text-[#111217]' },
  { bg: 'bg-[#86efac]', text: 'text-[#111217]' },
];

export function CategoryBubbleCluster({ categories }: { categories: CategoryStat[] }) {
  const top = useMemo(() => {
    const nonZero = categories.filter((c) => c.totalSeconds > 0);
    const sorted = [...nonZero].sort((a, b) => b.totalSeconds - a.totalSeconds);
    const total = sorted.reduce((acc, c) => acc + c.totalSeconds, 0);
    if (sorted.length === 0 || total === 0) return [];
    return sorted.slice(0, 4).map((c) => ({
      ...c,
      pct: Math.round((c.totalSeconds / total) * 100),
    }));
  }, [categories]);

  if (top.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-border/80 text-muted-foreground/60">
          0%
        </div>
        <p>No category time tracked in this period.</p>
      </div>
    );
  }

  const singlePos = ['left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-36 w-36 z-10'];
  const twoPos = [
    'left-[12%] top-[20%] h-32 w-32 z-10',
    'right-[12%] bottom-[12%] h-24 w-24 z-20',
  ];
  const multiPos = [
    'left-[8%] top-[24%] h-28 w-28 z-10',
    'right-[10%] bottom-[4%] h-24 w-24 z-20',
    'left-[38%] top-[4%] h-[76px] w-[76px] z-30',
    'right-[6%] top-[34%] h-12 w-12 z-20',
  ];
  const positions = top.length === 1 ? singlePos : top.length === 2 ? twoPos : multiPos;

  return (
    <div className="relative mx-auto h-52 w-full max-w-[260px]">
      {top.map((item, idx) => {
        const pal = BUBBLE_PALETTE[idx % BUBBLE_PALETTE.length];
        const pos = positions[idx] ?? positions[positions.length - 1];
        const isSmall = top.length > 3 && idx === 3;
        return (
          <div
            key={item.categoryId}
            title={`${item.name}: ${formatHumanDuration(item.totalSeconds)} (${item.pct}%)`}
            className={cn(
              'absolute flex flex-col items-center justify-center rounded-full text-center shadow-lg transition-transform duration-300 hover:scale-105',
              pal.bg,
              pal.text,
              pos
            )}
          >
            <span className={cn('font-bold leading-none tabular-nums', isSmall ? 'text-xs' : 'text-lg')}>
              {item.pct}%
            </span>
            {!isSmall && (
              <span className="mt-0.5 max-w-[78%] truncate text-[10px] font-medium opacity-85">
                {item.name}
              </span>
            )}
            {!isSmall && (
              <span className="mt-0.5 text-[9px] font-semibold opacity-70 tabular-nums">
                {formatHumanDuration(item.totalSeconds)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Focus Intensity Dot Matrix (Impressions map-inspired visual grid)       */
/* -------------------------------------------------------------------------- */

export function FocusDotMatrix({ dailySeries }: { dailySeries: DailySeriesPoint[] }) {
  const cols = 14;
  const rows = 7;

  const dots = useMemo(() => {
    const series = dailySeries.length > 0 ? dailySeries : [];
    const maxSec = Math.max(1, ...series.map((d) => d.actualSeconds));
    const hasAnyActivity = series.some((d) => d.actualSeconds > 0 || d.sessions > 0);

    const grid: { level: number; tip: string }[] = [];
    for (let r = 0; r < rows; r++) {
      // Map each row or pair of columns cleanly to series slots
      for (let c = 0; c < cols; c++) {
        const sIdx = series.length > 0 ? Math.floor((c / cols) * series.length) : 0;
        const datum = series[sIdx];
        const sec = datum?.actualSeconds ?? 0;
        const ratio = hasAnyActivity ? sec / maxSec : 0;
        const tip = datum
          ? `${datum.label}: ${formatHumanDuration(datum.actualSeconds)}`
          : 'No activity';

        if (!hasAnyActivity || sec === 0) {
          grid.push({ level: 0, tip });
        } else {
          // Fill bottom-up per column based on ratio so active days light up clearly
          const activeRows = Math.max(1, Math.round(ratio * rows));
          const rowFromBottom = rows - 1 - r;
          if (rowFromBottom < activeRows) {
            const level = ratio > 0.75 ? 3 : ratio > 0.35 ? 2 : 1;
            grid.push({ level, tip });
          } else {
            grid.push({ level: 0, tip });
          }
        }
      }
    }
    return grid;
  }, [dailySeries]);

  return (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
    >
      {dots.map((dot, idx) => (
        <span
          key={idx}
          title={dot.tip}
          className={cn(
            'aspect-square w-full rounded-full transition-colors',
            dot.level === 3 && 'bg-[#d0b3ff] shadow-[0_0_8px_rgba(208,179,255,0.65)]',
            dot.level === 2 && 'bg-[#8e74e8]',
            dot.level === 1 && 'bg-[#6351b5] dark:bg-[#57489e]',
            dot.level === 0 && 'bg-muted/60 dark:bg-white/[0.06]'
          )}
        />
      ))}
    </div>
  );
}

export function BentoIconLink({ to, title }: { to: string; title: string }) {
  return (
    <Link
      to={to}
      title={title}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-muted/40 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground dark:border-white/[0.08] dark:bg-white/[0.04]"
    >
      <PieChart className="h-3.5 w-3.5" />
    </Link>
  );
}
