# SocialSpace

A small social app (profiles, a feed, posts with images, video and documents, likes, comments and search) built to demonstrate moving a real application from a local machine to cloud hosting: the code through GitHub, the database through a dump and restore, and uploaded media from disk to S3-compatible object storage.

- **Frontend:** React + Vite
- **Backend:** Node.js + Express, one process
- **Database:** PostgreSQL
- **Auth:** JWT, passwords hashed with bcrypt
- **Media:** local disk or any S3-compatible bucket, chosen with one environment variable
- **Cache:** optional feed cache (in-memory or Altare KV)

## Contents

1. [Requirements](#1-requirements)
2. [Local installation](#2-local-installation)
3. [PostgreSQL database setup](#3-postgresql-database-setup)
4. [Demo accounts](#4-demo-accounts)
5. [Development and production commands](#5-development-and-production-commands)
6. [Environment variables](#6-environment-variables)
7. [Export and restore the database](#7-export-and-restore-the-database)
8. [GitHub repository setup](#8-github-repository-setup)
9. [Move media from local storage to object storage](#9-move-media-from-local-storage-to-object-storage)
10. [Optional feed cache](#10-optional-feed-cache)
11. [Cloud deployment](#11-cloud-deployment)
12. [Project structure](#12-project-structure)
13. [API overview](#13-api-overview)
14. [Security notes](#14-security-notes)

## 1. Requirements

| Tool       | Version                                    |
| ---------- | ------------------------------------------ |
| Node.js    | 20.19 or newer (22 or 24 recommended)      |
| PostgreSQL | 13 or newer, running locally               |
| DBeaver    | optional, for export and restore           |

Check what you have:

```bash
node -v
psql --version
```

## 2. Local installation

Run these from the project folder.

```bash
npm install
```

Create your configuration file:

```bash
# Windows (Command Prompt or PowerShell)
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Open `.env` and set at least:

```ini
DB_PASSWORD=your-postgres-password
JWT_SECRET=a-long-random-string
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then create the database, build the frontend and start the app:

```bash
npm run db:setup
npm run build
npm start
```

Open <http://localhost:3000> and sign in with a [demo account](#4-demo-accounts).

## 3. PostgreSQL database setup

`npm run db:setup` does all of this for you, using the connection values in `.env`:

1. Creates the database `socialspace_db` if it does not exist.
2. Applies `db/schema.sql` (tables, constraints, indexes, triggers).
3. Loads `db/seed.sql` (demo users, posts, comments, likes).
4. Copies the demo files from `db/seed-media/` into `uploads/`.

It is safe to run twice: if the tables already exist it changes nothing. To wipe everything and reload the demo data, run `npm run db:reset`.

To do the same by hand with PostgreSQL's own tools:

```bash
createdb -U postgres socialspace_db
psql -U postgres -d socialspace_db -f db/schema.sql
psql -U postgres -d socialspace_db -f db/seed.sql
npm run media:seed
```

### If the setup cannot connect

Run `npm run db:check`. It tests the login from `.env`, tries ports 5432 to 5436 on a local server and tells you which setting to change. The password is never printed.

| Message                                    | What to do                                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `DB_PASSWORD is empty`                     | Type your PostgreSQL password after `DB_PASSWORD=` in `.env` and save.                       |
| `rejected this user and password`          | `DB_USER` and `DB_PASSWORD` must be the login that works in pgAdmin or DBeaver.              |
| `login OK` on a different port             | You have more than one PostgreSQL server. Set `DB_PORT` to the port that says `login OK`.    |
| `nothing is listening` on every port       | PostgreSQL is not running. Start its Windows service (`postgresql-x64-…`).                   |

`DB_PASSWORD` is the password PostgreSQL already has (chosen when it was installed), not a new one.

**Forgotten the postgres password (Windows)**

1. Open `C:\Program Files\PostgreSQL\<version>\data\pg_hba.conf` in an editor run as administrator.
2. On the two `host` lines for `127.0.0.1/32` and `::1/128`, change the last word from `scram-sha-256` to `trust`. Save.
3. Restart the service: **Services → postgresql-x64-<version> → Restart**.
4. Open **SQL Shell (psql)**, press Enter through the prompts, then run `ALTER USER postgres PASSWORD 'your-new-password';`
5. Change `trust` back to `scram-sha-256` in `pg_hba.conf`, save and restart the service again.
6. Put the new password in `.env`.

### Tables

| Table      | Purpose                                                                    |
| ---------- | -------------------------------------------------------------------------- |
| `users`    | Accounts: username, email, bcrypt hash, name, bio, profile picture key     |
| `posts`    | Post text, author, timestamps                                              |
| `media`    | One row per attached file: kind, object key, original name, type, size     |
| `comments` | Comments on posts                                                          |
| `likes`    | One row per user per post (composite primary key)                          |

Deleting a user or a post cascades to everything that belongs to it. The schema uses no extensions, so a dump restores on any managed PostgreSQL service.

Media rows store an **object key** such as `images/3f1c….jpg`, never a full URL. That is what lets the same database work with local files today and a bucket later.

## 4. Demo accounts

All six accounts use the password **`demo1234`**.

| Username   | Name     | Email                       |
| ---------- | -------- | --------------------------- |
| `taha`     | Taha     | `taha@socialspace.test`     |
| `ahmed`    | Ahmed    | `ahmed@socialspace.test`    |
| `umar`     | Umar     | `umar@socialspace.test`     |
| `mohanned` | Mohanned | `mohanned@socialspace.test` |
| `mohammad` | Mohammad | `mohammad@socialspace.test` |
| `zayyan`   | Zayyan   | `zayyan@socialspace.test`   |

The seed contains 20 posts (11 images, 2 videos, 2 PDFs), 38 comments and 70 likes. Timestamps are relative to when the seed runs, so the feed always looks recent.

These accounts are for demonstration. Before sharing a public URL, change their passwords or remove them.

## 5. Development and production commands

| Command                 | What it does                                                                   |
| ----------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`           | API on port 3000 (restarts on change) and Vite on <http://localhost:5173>      |
| `npm run build`         | Builds the frontend into `client/dist/`                                        |
| `npm start`             | Starts the single production process, serving the API and the built frontend  |
| `npm run db:setup`      | Creates the database, schema, demo data and demo media                         |
| `npm run db:reset`      | Drops the tables and loads the demo data again                                 |
| `npm run db:check`      | Tests the database login in `.env` and reports what is wrong                   |
| `npm run media:seed`    | Copies demo media into `uploads/`                                              |
| `npm run media:migrate` | Uploads local media to the configured bucket                                   |

In development open port **5173**; Vite forwards `/api`, `/media` and `/health` to the API. In production there is only one port (`PORT`, default 3000).

Health check: `GET /health` returns `200` with `"database": "up"`, or `503` when PostgreSQL cannot be reached.

## 6. Environment variables

`.env.example` documents every variable. The important ones:

| Variable                                      | Default           | Purpose                                                               |
| --------------------------------------------- | ----------------- | --------------------------------------------------------------------- |
| `NODE_ENV`                                    | `development`     | Set to `production` when deployed                                     |
| `PORT`, `HOST`                                | `3000`, `0.0.0.0` | Where the process listens                                             |
| `DB_HOST` `DB_PORT` `DB_USER` `DB_PASSWORD` `DB_NAME` | local server | Connection as separate values                                      |
| `DATABASE_URL`                                |                   | Connection string; replaces the `DB_*` values when set                |
| `DATABASE_SSL`                                | `disable`         | `disable`, `require` or `verify-full`                                 |
| `DATABASE_SSL_CA`                             |                   | Path to the provider's CA certificate for `verify-full`               |
| `JWT_SECRET`                                  |                   | Signs login tokens; required in production, 32+ characters            |
| `JWT_EXPIRES_IN`                              | `7d`              | Session length                                                        |
| `STORAGE_DRIVER`                              | `local`           | `local` or `s3`                                                       |
| `UPLOAD_DIR`                                  | `uploads`         | Folder for local media                                                |
| `S3_ENDPOINT` `S3_REGION` `S3_BUCKET` `S3_ACCESS_KEY_ID` `S3_SECRET_ACCESS_KEY` | | Bucket connection for `s3`                    |
| `S3_PUBLIC_URL`                               |                   | Optional public base URL of the bucket                                |
| `CACHE_DRIVER`                                | `none`            | `none`, `memory` or `altare-kv`                                       |
| `KV_URL` `KV_NAMESPACE` `KV_TOKEN`            |                   | Altare KV connection for `altare-kv`                                  |

In production the app refuses to start without a proper `JWT_SECRET`.

### Connecting to a remote database

Use a connection string and turn TLS on:

```ini
DATABASE_URL=postgresql://user:password@host:5432/dbname?sslmode=require
```

`sslmode=require` encrypts the connection without verifying the certificate. To verify it as well, download the provider's certificate and set:

```ini
DATABASE_SSL=verify-full
DATABASE_SSL_CA=./certs/database-ca.pem
```

## 7. Export and restore the database

### With DBeaver

DBeaver runs PostgreSQL's own `pg_dump` and `pg_restore`, so it needs to know where they are. Open the connection's settings (**Edit Connection → PostgreSQL**) and choose the **Local Client**: the `bin` folder of a PostgreSQL installation, for example `C:\Program Files\PostgreSQL\17\bin`.

**Export**

1. In the Database Navigator, right-click **socialspace_db → Tools → Backup**.
2. Select the `public` schema and all five tables, then **Next**.
3. Set **Format** to `Custom` (or `Plain` for a readable `.sql` file).
4. Tick **Do not backup privileges** and **Discard objects owner**. The local `postgres` user will not exist on a managed service, and these two options keep the dump free of references to it.
5. Choose an output folder and **Start**.

**Restore**

1. Connect DBeaver to the target database (an empty database, local or remote).
2. Right-click the target database **→ Tools → Restore**.
3. Set **Format** to match the backup, choose the backup file and tick **Discard objects owner**.
4. **Start**, then refresh the navigator and check the tables.

For a `Plain` backup use **Tools → Execute script** instead of Restore.

### With PostgreSQL native tools

```bash
# Export (custom format)
pg_dump -U postgres -h localhost -Fc --no-owner --no-privileges -d socialspace_db -f socialspace_db.dump

# Restore into an empty database
pg_restore --no-owner --no-privileges -d "postgresql://user:password@host:5432/dbname?sslmode=require" socialspace_db.dump

# Or as plain SQL
pg_dump -U postgres -h localhost --no-owner --no-privileges -d socialspace_db -f socialspace_db.sql
psql "postgresql://user:password@host:5432/dbname?sslmode=require" -f socialspace_db.sql
```

Check the result by comparing row counts on both sides:

```sql
SELECT (SELECT count(*) FROM users)    AS users,
       (SELECT count(*) FROM posts)    AS posts,
       (SELECT count(*) FROM media)    AS media,
       (SELECT count(*) FROM comments) AS comments,
       (SELECT count(*) FROM likes)    AS likes;
```

Two things to know:

- Restoring into the same or a newer PostgreSQL version works. If your local server is **newer** than the target, export in `Plain` format with the target version's `pg_dump`, or expect to remove a few unsupported settings from the top of the file.
- A database dump does **not** contain uploaded files. The rows keep their object keys, and the files are moved separately in [section 9](#9-move-media-from-local-storage-to-object-storage).

Dump files are listed in `.gitignore`. Keep them out of the repository.

## 8. GitHub repository setup

`.gitignore` already excludes `node_modules/`, `.env`, `uploads/`, `client/dist/` and database dumps. The demo media in `db/seed-media/` is tracked on purpose.

```bash
git init
git add .
git status          # confirm .env and uploads/ are NOT listed
git commit -m "SocialSpace: initial commit"
git branch -M main
```

Create an empty repository on GitHub (no README, no .gitignore), then:

```bash
git remote add origin https://github.com/<your-username>/socialspace.git
git push -u origin main
```

From then on, every `git push` to `main` can trigger an automatic deployment on the host.

## 9. Move media from local storage to object storage

The app reads and writes files only through a storage adapter (`server/storage/`), with two drivers:

| `STORAGE_DRIVER` | Files live in                 | Served from                                            |
| ---------------- | ----------------------------- | ------------------------------------------------------ |
| `local`          | `uploads/<folder>/<file>`     | `/media/<key>` by the app                              |
| `s3`             | `<bucket>/<folder>/<file>`    | `S3_PUBLIC_URL/<key>` if set, otherwise `/media/<key>` streamed by the app |

Folders are `profiles/`, `images/`, `videos/` and `documents/`. Because the database stores only the key, the same rows are valid for both drivers and nothing in the database changes during the move.

**Steps**

1. Create a bucket and an access key with read and write permission on it.
2. Add the bucket settings to `.env`, leaving `STORAGE_DRIVER=local` for now:

   ```ini
   S3_ENDPOINT=https://u3-eu.altare.global
   S3_REGION=eu
   S3_BUCKET=your-bucket-name
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   ```

3. See what would be uploaded, then upload it:

   ```bash
   npm run media:migrate -- --dry-run
   npm run media:migrate
   ```

   The script reads every object key the database refers to (post attachments and profile pictures), uploads the matching local file under the **same key** with the right content type, and skips anything already in the bucket. It can be run again safely; `--force` uploads everything again. Local files are left in place.

4. Switch the driver and restart:

   ```ini
   STORAGE_DRIVER=s3
   ```

5. Optional: if the bucket is public, set `S3_PUBLIC_URL` so browsers fetch media directly from it instead of through the app.

   ```ini
   S3_PUBLIC_URL=https://your-bucket-name.u3.altare.global
   ```

To go back, set `STORAGE_DRIVER=local` again. Files uploaded while on `s3` exist only in the bucket.

### Altare U3 specifics

Checked against the Altare documentation (<https://docs.altare.gg/u3>) in December 2026:

- Endpoints are `https://u3-us.altare.global` (region `us`), `https://u3-eu.altare.global` (`eu`) and `https://u3-asia.altare.global` (`asia`).
- U3 requires path-style addressing. This app uses it by default (`S3_FORCE_PATH_STYLE=true`).
- Access keys cannot create buckets; create the bucket in the console first.
- Connecting a bucket to an app in the Altare console injects `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_FORCE_PATH_STYLE`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. The app reads those names as they are, so no extra configuration is needed.
- A bucket with public access turned on serves files at `https://<bucket>.u3.altare.global/<key>`.

## 10. Optional feed cache

The app works without any cache. When one is configured, each page of the feed is cached and reused until it expires or something changes.

| `CACHE_DRIVER` | Behaviour                                                              |
| -------------- | ---------------------------------------------------------------------- |
| `none`         | Default. Every request reads PostgreSQL.                               |
| `memory`       | Cache inside the app process. Good for trying it locally.              |
| `altare-kv`    | Altare KV over its REST API.                                           |

Cached pages are deleted whenever a post is created, edited or deleted, a comment is added or removed, a post is liked or unliked, or a profile changes. The signed-in user's own likes are never cached; they are added to each response.

The feed response carries an `X-Cache` header (`HIT`, `MISS`, or `BYPASS` when caching is off), which is an easy way to show the cache working in the browser's network tab.

If the cache service is unreachable, the app logs a warning and serves from PostgreSQL.

### Altare KV

The provider in `server/cache/altareKv.js` follows the REST reference at <https://docs.altare.gg/kv/api> (checked December 2026): bearer-token auth, `GET`/`PUT /v1/ns/{namespace}/values/{key}`, `expiration_ttl` in seconds with a minimum of 60, and `GET /keys?prefix=` with `POST /bulk/delete` for invalidation.

```ini
CACHE_DRIVER=altare-kv
KV_NAMESPACE=ns_xxxxxxxxxxxxxxxxxxxx   # the namespace ID, not its name
KV_TOKEN=...                           # a "Read and write" token
# KV_URL=http://172.18.0.1:7700        # optional, from an app running on Altare
```

Altare KV is eventually consistent: a change reaches other regions in about a second, so a reader far from the app can see the previous feed page for a moment after an update.

This provider has been exercised against a local stand-in for that API, not against a live Altare namespace. Confirm it once after you create your namespace: load the feed twice and look for `X-Cache: HIT`.

## 11. Cloud deployment

The app is ready for a small server or platform plan: one process, a configurable port, a bind address of `0.0.0.0`, the frontend served by Express, and a health endpoint.

**General checklist**

1. Push the code to GitHub ([section 8](#8-github-repository-setup)).
2. Create a managed PostgreSQL database and restore your dump into it ([section 7](#7-export-and-restore-the-database)).
3. Create a bucket and migrate the media ([section 9](#9-move-media-from-local-storage-to-object-storage)).
4. Create the app from the GitHub repository with these commands:

   | Setting         | Value           |
   | --------------- | --------------- |
   | Install command | `npm install`   |
   | Build command   | `npm run build` |
   | Start command   | `npm start`     |
   | Health path     | `/health`       |

5. Set the environment variables:

   ```ini
   NODE_ENV=production
   JWT_SECRET=<a new random secret, not the local one>
   DATABASE_URL=postgresql://...?sslmode=require
   STORAGE_DRIVER=s3
   S3_ENDPOINT=...
   S3_REGION=...
   S3_BUCKET=...
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   ```

   Do not set `PORT` by hand if the platform provides it.

6. Deploy, open `/health`, then sign in.

**Altare notes** (from <https://docs.altare.gg/apps> and <https://docs.altare.gg/databases/postgres>, December 2026)

- Apps must listen on `0.0.0.0` and the port in `PORT`. This app does both.
- Install, Build and Start commands are set per app; a `Procfile` `web` entry also sets the start command, and one is included.
- Supported Node.js versions are 20, 22, 24 and 26.
- Environment variables are set under **Deployments → Settings**; saving them redeploys.
- The health path is set under **Deployments → Settings → Health and caching**. A new version goes live once the path answers within 90 seconds.
- By default every push to the connected branch deploys automatically.
- Managed PostgreSQL is version 17 and requires TLS. The connection string ends in `?sslmode=require`, which this app honours.
- The Always Free plan includes one PostgreSQL database (1 GB), 10 GB of U3 storage and 1 GB of KV. The demo database is well under 1 MB and the demo media is about 1.5 MB.

**Before object storage is set up**

With `STORAGE_DRIVER=local` on a cloud host, files are written to the server's own disk. The Altare documentation does not say whether that disk survives a redeploy, so treat it as temporary: anything uploaded may be lost when the app is rebuilt. If you want the demo media to appear at that stage, use `npm run build && npm run media:seed` as the build command. Moving to object storage removes the problem.

The build tools (`vite`, `@vitejs/plugin-react`) are listed under `dependencies` rather than `devDependencies`, so the build still works on hosts that install with `NODE_ENV=production`.

## 12. Project structure

```
socialspace/
├── client/                  React frontend (Vite)
│   ├── index.html
│   ├── public/
│   └── src/
│       ├── components/      Shell, PostCard, Composer, Comments, MediaGallery …
│       ├── pages/           Auth, Feed, Profile, Search
│       ├── lib/             API client, auth and toast context, formatting
│       └── styles.css
├── server/                  Express backend
│   ├── index.js             Starts the process
│   ├── app.js               Middleware, routes, static frontend
│   ├── config.js            Reads environment variables
│   ├── db.js                PostgreSQL pool, SSL handling
│   ├── routes/              auth, users, posts, comments, search, media
│   ├── middleware/          auth (JWT), upload (validation)
│   ├── storage/             Storage adapter: local.js, s3.js
│   ├── cache/               Cache adapter: memory.js, altareKv.js
│   └── lib/                 Errors, validation, post queries
├── db/
│   ├── schema.sql
│   ├── seed.sql
│   └── seed-media/          Demo files (tracked in git)
├── scripts/
│   ├── db-setup.js          Create database, schema, seed
│   ├── seed-media.js        Copy demo files into uploads/
│   ├── migrate-media.js     Upload local media to the bucket
│   └── dev.js               Run API and Vite together
├── uploads/                 Local media (ignored by git)
├── .env.example
├── Procfile
└── vite.config.js
```

## 13. API overview

All routes are under `/api`. Everything except register, login and file downloads requires `Authorization: Bearer <token>`.

| Method and path                        | Purpose                                             |
| -------------------------------------- | --------------------------------------------------- |
| `POST /auth/register`                  | Create an account, returns a token                  |
| `POST /auth/login`                     | Sign in with username or email                      |
| `GET /auth/me`                         | The signed-in account                               |
| `GET /posts?cursor=`                   | Feed, newest first, 10 per page                     |
| `POST /posts`                          | Create a post (`multipart/form-data`: `body`, `files`) |
| `GET` `PATCH` `DELETE /posts/:id`      | Read, edit text, delete (owner only for changes)    |
| `PUT` `DELETE /posts/:id/like`         | Like, unlike                                        |
| `GET` `POST /posts/:id/comments`       | List, add comments                                  |
| `DELETE /comments/:id`                 | Delete a comment (its author or the post's owner)   |
| `GET /users/:username`                 | Profile                                             |
| `GET /users/:username/posts?cursor=`   | A user's posts                                      |
| `PATCH /users/me`                      | Update name and bio                                 |
| `PUT /users/me/avatar`                 | Replace profile picture (`multipart/form-data`: `avatar`) |
| `GET /search?q=`                       | People and posts                                    |
| `GET /media/:id/download`              | Download an attachment with its original filename   |

Outside `/api`: `GET /health`, and `GET /media/<key>` for media files.

### Upload rules

| Kind      | Extensions                             | Size limit |
| --------- | -------------------------------------- | ---------- |
| Image     | jpg, jpeg, png, gif, webp              | 5 MB       |
| Video     | mp4, webm                              | 25 MB      |
| Document  | pdf, docx, xlsx, pptx, txt, csv        | 10 MB      |
| Profile picture | jpg, jpeg, png, gif, webp        | 2 MB       |

Up to 4 files per post. Each file's leading bytes are checked against its extension, and it is stored under a random name; the original name is kept in the database for display and download.

## 14. Security notes

- Passwords are hashed with bcrypt and never returned by the API.
- Every SQL statement is parameterized.
- Posts, comments and profile changes are checked against the signed-in user on the server.
- `helmet` sets security headers including a Content Security Policy; sign-in and registration are rate limited, as is the API as a whole.
- Uploads are limited by type, content and size. SVG and HTML files are not accepted.
- Media is readable by anyone who has its URL, the same as a public bucket. Keys are random, but do not use this app for private files without adding signed URLs.
- The login token is kept in the browser's `localStorage`. All application data comes from PostgreSQL through the API.
- Serve the app over HTTPS in production. The cloud platform normally provides this.
