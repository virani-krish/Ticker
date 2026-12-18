import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import categoryRoutes from './routes/category.routes.js';
import taskRoutes from './routes/task.routes.js';
import sessionRoutes from './routes/session.routes.js';
import goalRoutes from './routes/goal.routes.js';
import reminderRoutes from './routes/reminder.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import calendarRoutes from './routes/calendar.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import noteRoutes from './routes/note.routes.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
  const frontendIndexPath = path.join(frontendDistPath, 'index.html');

  const allowedOrigins = new Set([
    ...env.clientUrl
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    ...(env.renderExternalUrl ? [env.renderExternalUrl] : []),
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
  ]);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin/non-browser clients (curl, native HTTP) and configured web/Capacitor origins
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Capacitor-Native'],
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'ticker' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/sessions', sessionRoutes);
  app.use('/api/goals', goalRoutes);
  app.use('/api/reminders', reminderRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/calendar', calendarRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/notes', noteRoutes);

  app.use('/api', notFoundHandler);

  if (env.nodeEnv === 'production' && fs.existsSync(frontendIndexPath)) {
    app.use(express.static(frontendDistPath));
    app.get('*', (_req, res) => {
      res.sendFile(frontendIndexPath);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
