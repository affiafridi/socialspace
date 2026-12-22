// Tests the PostgreSQL login from .env and says exactly what is wrong.
//   npm run db:check
// For a local server it also tries the neighbouring ports (5432–5436), because a
// second PostgreSQL installation on the same machine listens on the next port up.
// The password is never printed.
import pg from 'pg';
import { config } from '../server/config.js';
import { databaseName, pgConfig } from '../server/db.js';

const NO_PASSWORD = /password must be a string/i;

async function tryLogin(overrides = {}) {
  const client = new pg.Client({ ...pgConfig({ database: 'postgres' }), ...overrides, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    const version = (await client.query('SHOW server_version')).rows[0].server_version;
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName()]);
    return { ok: true, version, hasDatabase: found.rowCount > 0 };
  } catch (err) {
    if (NO_PASSWORD.test(err.message)) return { ok: false, reason: 'no password set in .env' };
    if (err.code === '28P01') return { ok: false, running: true, reason: 'PostgreSQL is running here, but it rejected this user and password' };
    if (err.code === '28000') return { ok: false, running: true, reason: 'PostgreSQL is running here, but it does not allow this login' };
    if (err.code === 'ECONNREFUSED') return { ok: false, reason: 'nothing is listening on this port' };
    if (/timeout/i.test(err.message)) return { ok: false, reason: 'no answer (timed out)' };
    return { ok: false, reason: err.message };
  } finally {
    await client.end().catch(() => {});
  }
}

if (config.db.url) {
  const result = await tryLogin();
  console.log(result.ok ? `DATABASE_URL works (PostgreSQL ${result.version}).` : `DATABASE_URL failed: ${result.reason}.`);
  process.exit(result.ok ? 0 : 1);
}

const { host, port, user } = config.db;
const local = ['localhost', '127.0.0.1', '::1'].includes(host);
const ports = local ? [...new Set([port, 5432, 5433, 5434, 5435, 5436])] : [port];

console.log(`Testing user "${user}" on ${host} with the password from .env (${config.db.password.length} characters)\n`);

let working = null;
let running = 0;
for (const candidate of ports) {
  const result = await tryLogin({ port: candidate });
  if (result.running) running += 1;
  if (result.ok) {
    running += 1;
    working ??= { port: candidate, ...result };
    console.log(`  port ${candidate}: login OK, PostgreSQL ${result.version}${result.hasDatabase ? `, "${databaseName()}" exists` : ''}`);
  } else {
    console.log(`  port ${candidate}: ${result.reason}`);
  }
}

console.log('');
if (working && working.port === port) {
  console.log('The settings in .env are correct. Run "npm run db:setup".');
} else if (working) {
  console.log(`The password is right, but for the server on port ${working.port}. In .env set DB_PORT=${working.port}, then run "npm run db:setup".`);
} else if (!config.db.password) {
  console.log('DB_PASSWORD is empty. Open .env, type your PostgreSQL password after DB_PASSWORD= and save it.');
} else if (running) {
  console.log(`PostgreSQL is running, but no server accepted user "${user}" with this password.`);
  console.log('Use the exact username and password that connect in pgAdmin or DBeaver, or reset the password (README, "If the setup cannot connect").');
} else {
  console.log('No PostgreSQL server answered. Start the PostgreSQL service (Windows: Services → postgresql-x64-…), then try again.');
}
process.exit(working ? 0 : 1);
