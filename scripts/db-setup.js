// Creates the database (if needed), applies db/schema.sql, loads db/seed.sql
// and copies the demo media into uploads/.
//
//   npm run db:setup               first-time setup; does nothing if tables already exist
//   npm run db:reset               drop everything and start again from the seed
//   npm run db:setup -- --no-seed  schema only, no demo data
import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { config } from '../server/config.js';
import { databaseName, pgConfig } from '../server/db.js';
import { copySeedMedia } from './seed-media.js';

const args = new Set(process.argv.slice(2));
const reset = args.has('--reset');
const seed = !args.has('--no-seed');
const dbName = databaseName();

const readSql = (file) => fs.readFile(path.join(config.root, 'db', file), 'utf8');

async function connect(database) {
  const client = new pg.Client({ ...pgConfig({ database }), connectionTimeoutMillis: 10_000 });
  await client.connect();
  return client;
}

async function ensureDatabase() {
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) throw new Error(`Unsupported database name "${dbName}".`);

  let admin;
  try {
    admin = await connect('postgres');
  } catch (err) {
    // Managed services often hide the "postgres" database; the target database already exists there.
    if (['28P01', '28000'].includes(err.code) || err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND' || NO_PASSWORD.test(err.message)) throw err;
    console.log(`Could not open the maintenance database (${err.message}); assuming "${dbName}" exists.`);
    return;
  }
  try {
    const found = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (found.rowCount) {
      console.log(`Database "${dbName}" already exists.`);
    } else {
      await admin.query(`CREATE DATABASE "${dbName}" ENCODING 'UTF8'`);
      console.log(`Created database "${dbName}".`);
    }
  } finally {
    await admin.end();
  }
}

// node-postgres reports a missing password with this message.
const NO_PASSWORD = /password must be a string/i;

function explain(err) {
  if (NO_PASSWORD.test(err.message)) return 'DB_PASSWORD is empty. Open the .env file, type your PostgreSQL password after DB_PASSWORD= and save it.';
  if (err.code === 'ECONNREFUSED') return 'PostgreSQL is not accepting connections. Check that the service is running and the host and port in .env are right.';
  if (err.code === '28P01') return 'PostgreSQL rejected the password. Check DB_USER and DB_PASSWORD (or DATABASE_URL) in .env.';
  if (err.code === '28000') return 'PostgreSQL rejected the login. Check DB_USER in .env and the server\'s pg_hba.conf.';
  if (err.code === 'ENOTFOUND') return 'The database host could not be found. Check DB_HOST or DATABASE_URL in .env.';
  if (err.code === '42501') return 'This database user is not allowed to do that. Use a user that can create databases and tables.';
  return err.message;
}

async function main() {
  await ensureDatabase();
  const db = await connect();

  try {
    const existing = await db.query("SELECT to_regclass('public.users') IS NOT NULL AS present");
    const hasTables = existing.rows[0].present;

    if (hasTables && !reset) {
      console.log('Tables already exist, so nothing was changed. Run "npm run db:reset" to wipe and reload the demo data.');
    } else {
      if (hasTables) {
        await db.query('DROP TABLE IF EXISTS likes, comments, media, posts, users CASCADE; DROP FUNCTION IF EXISTS set_updated_at() CASCADE;');
        console.log('Dropped existing tables.');
      }
      await db.query(await readSql('schema.sql'));
      console.log('Applied db/schema.sql.');
      if (seed) {
        await db.query(await readSql('seed.sql'));
        console.log('Loaded db/seed.sql.');
      }
    }

    const counts = await db.query(`
      SELECT (SELECT count(*) FROM users)::int AS users, (SELECT count(*) FROM posts)::int AS posts,
             (SELECT count(*) FROM media)::int AS media, (SELECT count(*) FROM comments)::int AS comments,
             (SELECT count(*) FROM likes)::int AS likes`);
    const c = counts.rows[0];
    console.log(`Rows: ${c.users} users, ${c.posts} posts, ${c.media} media, ${c.comments} comments, ${c.likes} likes.`);
  } finally {
    await db.end();
  }

  if (seed) {
    if (config.storage.driver === 'local') {
      const media = await copySeedMedia({ force: reset });
      console.log(`Demo media: ${media.copied} copied, ${media.skipped} already present in ${media.target}`);
    } else {
      console.log('STORAGE_DRIVER is not "local", so demo media was not copied. Use "npm run media:migrate" to upload it.');
    }
    console.log('\nSign in with any demo account, for example  taha / demo1234');
  }
}

main().catch((err) => {
  console.error(`\nDatabase setup failed: ${explain(err)}`);
  process.exit(1);
});
