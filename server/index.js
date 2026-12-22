import fs from 'node:fs';
import path from 'node:path';
import { assertProductionConfig, config } from './config.js';
import { databaseName, pool } from './db.js';
import { cache } from './cache/index.js';
import { storage } from './storage/index.js';
import { createApp } from './app.js';

try {
  assertProductionConfig();
} catch (err) {
  console.error(`Configuration error: ${err.message}`);
  process.exit(1);
}

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  const builtClient = fs.existsSync(path.join(config.clientDist, 'index.html'));
  console.log(`SocialSpace listening on http://${config.host}:${config.port} (${config.env})`);
  console.log(`  database: ${databaseName()}   storage: ${storage.driver}   cache: ${cache.driver}`);
  if (!builtClient) {
    console.log('  frontend: not built — run "npm run build", or "npm run dev" for development.');
  }
});

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : err);
  process.exit(1);
});

// Fail early with a clear message when the database is unreachable.
pool.query('SELECT 1').catch((err) => {
  console.error(`[db] cannot reach PostgreSQL: ${err.message}`);
  console.error('     Check the DATABASE_URL / DB_* values in .env, then run "npm run db:setup".');
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down.`);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
