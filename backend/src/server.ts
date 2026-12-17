import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { startBackgroundJobs } from './jobs/scheduler.job.js';

async function bootstrap() {
  try {
    await connectDB();
    console.log('[DB] Connected to MongoDB Atlas');
    startBackgroundJobs();

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`[Server] My Productivity OS API listening on http://localhost:${env.port}`);
    });

    const shutdown = async () => {
      console.log('[Server] Shutting down gracefully...');
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[Startup Error]', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

bootstrap();
