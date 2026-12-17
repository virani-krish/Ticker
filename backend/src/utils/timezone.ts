import { DateTime } from 'luxon';

export function getDayBoundsUTC(dateStr: string, timezone: string): { start: Date; end: Date } {
  const dt = DateTime.fromISO(dateStr, { zone: timezone });
  if (!dt.isValid) {
    throw new Error(`Invalid date "${dateStr}" for timezone "${timezone}"`);
  }
  return {
    start: dt.startOf('day').toUTC().toJSDate(),
    end: dt.endOf('day').toUTC().toJSDate(),
  };
}

export function getRangeBoundsUTC(
  startDate: string,
  endDate: string,
  timezone: string
): { start: Date; end: Date } {
  const startDt = DateTime.fromISO(startDate, { zone: timezone });
  const endDt = DateTime.fromISO(endDate, { zone: timezone });
  if (!startDt.isValid || !endDt.isValid) {
    throw new Error('Invalid date range');
  }
  return {
    start: startDt.startOf('day').toUTC().toJSDate(),
    end: endDt.endOf('day').toUTC().toJSDate(),
  };
}

export function getTodayDateString(timezone: string): string {
  return DateTime.now().setZone(timezone).toISODate() || DateTime.utc().toISODate()!;
}

export function getCurrentWeekBounds(timezone: string): {
  startDate: string;
  endDate: string;
  startUTC: Date;
  endUTC: Date;
} {
  const now = DateTime.now().setZone(timezone);
  const start = now.startOf('week'); // Monday
  const end = now.endOf('week'); // Sunday
  return {
    startDate: start.toISODate()!,
    endDate: end.toISODate()!,
    startUTC: start.toUTC().toJSDate(),
    endUTC: end.toUTC().toJSDate(),
  };
}

export function getCurrentMonthBounds(timezone: string): {
  startDate: string;
  endDate: string;
  startUTC: Date;
  endUTC: Date;
} {
  const now = DateTime.now().setZone(timezone);
  const start = now.startOf('month');
  const end = now.endOf('month');
  return {
    startDate: start.toISODate()!,
    endDate: end.toISODate()!,
    startUTC: start.toUTC().toJSDate(),
    endUTC: end.toUTC().toJSDate(),
  };
}

export function parseLocalDateTimeToUTC(
  dateStr: string,
  timeStr: string,
  timezone: string
): Date {
  const dt = DateTime.fromISO(`${dateStr}T${timeStr}`, { zone: timezone });
  if (!dt.isValid) {
    throw new Error(`Invalid date/time: ${dateStr} ${timeStr}`);
  }
  return dt.toUTC().toJSDate();
}

export function formatUTCDateInZone(date: Date, timezone: string): string {
  return DateTime.fromJSDate(date).setZone(timezone).toISODate()!;
}
