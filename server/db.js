import fs from 'node:fs';
import pg from 'pg';
import { config } from './config.js';

const SSL_OFF = ['', 'disable', 'false', '0', 'off', 'no'];

// DATABASE_SSL follows libpq naming:
//   disable     - no TLS (local development)
//   require     - encrypted, server certificate not verified
//   verify-full - encrypted and verified (set DATABASE_SSL_CA for a provider-issued certificate)
function sslOptions(mode) {
  if (SSL_OFF.includes(mode)) return false;
  const ca = config.db.sslCa ? fs.readFileSync(config.db.sslCa, 'utf8') : undefined;
  if (mode === 'verify-full' || mode === 'verify-ca') return { rejectUnauthorized: true, ca };
  return { rejectUnauthorized: false };
}

// Builds the node-postgres config. `database` can be overridden so the setup
// script can connect to the maintenance database before socialspace_db exists.
export function pgConfig({ database } = {}) {
  let mode = config.db.ssl;

  if (config.db.url) {
    const url = new URL(config.db.url);
    // sslmode in the URL is honoured unless DATABASE_SSL is set explicitly.
    if (!mode) mode = (url.searchParams.get('sslmode') || '').toLowerCase();
    for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'channel_binding']) url.searchParams.delete(key);
    if (database) url.pathname = `/${database}`;
    return { connectionString: url.toString(), ssl: sslOptions(mode) };
  }

  return {
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: database || config.db.name,
    ssl: sslOptions(mode),
  };
}

export function databaseName() {
  if (config.db.url) return decodeURIComponent(new URL(config.db.url).pathname.replace(/^\//, '')) || 'postgres';
  return config.db.name;
}

export const pool = new pg.Pool({
  ...pgConfig(),
  max: config.db.poolMax,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

// Every statement in the app goes through here with $1, $2 … placeholders.
export const query = (text, params) => pool.query(text, params);

export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
