import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import {
  getDayBoundsUTC,
  getRangeBoundsUTC,
  parseLocalDateTimeToUTC,
} from '../utils/timezone.js';
import { createCategorySchema } from '../controllers/category.controller.js';
import { createTaskSchema } from '../controllers/task.controller.js';
import { manualTimeSchema } from '../controllers/session.controller.js';
import { createGoalSchema } from '../controllers/goal.controller.js';
import { createReminderSchema } from '../controllers/reminder.controller.js';
import { createNoteSchema } from '../controllers/note.controller.js';
import {
  subscribePushSchema,
  unsubscribePushSchema,
} from '../controllers/notification.controller.js';

describe('API Security & Health', () => {
  const app = createApp();

  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated access to private endpoints with 401', async () => {
    const endpoints = [
      '/api/auth/me',
      '/api/categories',
      '/api/tasks',
      '/api/sessions/active',
      '/api/goals',
      '/api/reminders',
      '/api/notes',
      '/api/dashboard/summary',
      '/api/analytics/weekly',
      '/api/notifications/push/config',
    ];

    for (const path of endpoints) {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });
});

describe('Timezone Utilities', () => {
  it('computes accurate UTC day bounds for Asia/Kolkata (+05:30)', () => {
    const { start, end } = getDayBoundsUTC('2026-12-16', 'Asia/Kolkata');
    expect(start.toISOString()).toBe('2026-12-15T18:30:00.000Z');
    expect(end.toISOString()).toBe('2026-12-16T18:29:59.999Z');
  });

  it('parses local date + time into UTC accurately', () => {
    const dt = parseLocalDateTimeToUTC('2026-12-16', '10:00', 'Asia/Kolkata');
    expect(dt.toISOString()).toBe('2026-12-16T04:30:00.000Z');
  });

  it('computes multi-day UTC bounds across a week', () => {
    const { start, end } = getRangeBoundsUTC('2026-12-14', '2026-12-20', 'UTC');
    expect(start.toISOString()).toBe('2026-12-14T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-20T23:59:59.999Z');
  });
});

describe('Schema Validation', () => {
  it('validates dynamic category color hex format', () => {
    expect(
      createCategorySchema.safeParse({
        name: 'Research',
        color: '#6366f1',
        icon: 'BookOpen',
      }).success
    ).toBe(true);

    expect(
      createCategorySchema.safeParse({
        name: 'BadColor',
        color: 'indigo',
        icon: 'BookOpen',
      }).success
    ).toBe(false);
  });

  it('requires title and categoryId for tasks', () => {
    expect(
      createTaskSchema.safeParse({
        title: 'Build Timer',
        categoryId: '65f000000000000000000001',
      }).success
    ).toBe(true);

    expect(
      createTaskSchema.safeParse({
        title: 'Missing Category',
      }).success
    ).toBe(false);
  });

  it('requires either start/end time or positive durationMinutes for manual time', () => {
    expect(
      manualTimeSchema.safeParse({
        date: '2026-12-16',
        startTime: '09:00',
        endTime: '10:30',
      }).success
    ).toBe(true);

    expect(
      manualTimeSchema.safeParse({
        date: '2026-12-16',
        durationMinutes: 45,
      }).success
    ).toBe(true);

    expect(
      manualTimeSchema.safeParse({
        date: '2026-12-16',
      }).success
    ).toBe(false);
  });

  it('validates goal and reminder schemas', () => {
    expect(
      createGoalSchema.safeParse({
        title: 'Finish DSA Sheet',
        goalType: 'Daily',
        trackingMode: 'todo',
        startDate: '2026-12-16',
        endDate: '2026-12-16',
      }).success
    ).toBe(true);

    expect(
      createReminderSchema.safeParse({
        title: 'Standup',
        date: '2026-12-16',
        time: '09:30',
        recurrence: 'Daily',
      }).success
    ).toBe(true);
  });

  it('validates note schema', () => {
    expect(
      createNoteSchema.safeParse({
        title: 'Architecture Ideas',
        content: 'Split bundles and add offline caching',
        tags: ['frontend', 'ideas'],
        color: 'purple',
        isPinned: true,
      }).success
    ).toBe(true);

    expect(
      createNoteSchema.safeParse({
        title: '',
      }).success
    ).toBe(false);
  });

  it('validates push subscription schemas', () => {
    expect(
      subscribePushSchema.safeParse({
        endpoint: 'https://fcm.googleapis.com/fcm/send/sample-endpoint',
        keys: {
          p256dh: 'sample-p256dh-key',
          auth: 'sample-auth-key',
        },
      }).success
    ).toBe(true);

    expect(
      subscribePushSchema.safeParse({
        endpoint: 'not-a-url',
        keys: { p256dh: '', auth: '' },
      }).success
    ).toBe(false);

    expect(
      unsubscribePushSchema.safeParse({
        endpoint: 'https://fcm.googleapis.com/fcm/send/sample-endpoint',
      }).success
    ).toBe(true);
  });
});
