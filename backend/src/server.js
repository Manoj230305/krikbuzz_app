import http from 'http';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { closePool } from './db/pool.js';
import { seedDatabase } from '../seeds/seed.js';
import { eventBus } from './services/eventBus.js';
import { socketServer } from './websocket/socketServer.js';
import { simulatorWorker } from './simulator/simulatorWorker.js';
import { commentaryWorker } from './jobs/commentaryWorker.js';

async function startServer() {
  if (
    env.nodeEnv === 'production' &&
    (!env.jwtSecret ||
      env.jwtSecret.includes('change_this') ||
      env.jwtSecret.includes('dev_secret'))
  ) {
    console.warn(
      '[Security Warning] JWT_SECRET is using a default placeholder in production. Set a strong random JWT_SECRET.'
    );
  }

  await seedDatabase();
  await eventBus.init();

  const app = createApp();
  const server = http.createServer(app);
  socketServer.attach(server);

  commentaryWorker.start();
  if (env.simulatorAutoStart) {
    simulatorWorker.start();
  }

  server.listen(env.port, () => {
    console.log(`[Server] Krikbuzz Live backend listening on http://localhost:${env.port}`);
    console.log(`[Server] WebSocket endpoint ready at ws://localhost:${env.port}/ws`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[Server] Received ${signal}, shutting down gracefully...`);
    simulatorWorker.stop();
    commentaryWorker.stop();
    await socketServer.close();
    await eventBus.close();
    await new Promise((resolve) => server.close(resolve));
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  if (err?.code === 'ECONNREFUSED' || err?.errors?.some?.((e) => e.code === 'ECONNREFUSED')) {
    console.error(
      '\n[Server] Cannot connect to PostgreSQL at',
      env.databaseUrl.replace(/:[^:@]+@/, ':***@'),
      '\n[Server] Fix: Start Docker Desktop, then run `docker compose up -d` in the project root.\n'
    );
  } else {
    console.error('[Server] Fatal startup error:', err);
  }
  process.exit(1);
});
