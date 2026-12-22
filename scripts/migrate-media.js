// Uploads every file the database refers to from the local upload folder to
// the S3-compatible bucket, keeping each object key exactly as stored in the
// database ("images/abc.jpg" on disk becomes "images/abc.jpg" in the bucket).
// No rows are changed, so every post and profile keeps pointing at its file.
//
//   npm run media:migrate -- --dry-run   list what would be uploaded
//   npm run media:migrate                upload files that are not in the bucket yet
//   npm run media:migrate -- --force     upload everything again
//
// Needs the S3_* variables in .env. STORAGE_DRIVER can stay "local" while this
// runs; switch it to "s3" and restart the app once the migration reports success.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../server/config.js';
import { pool, query } from '../server/db.js';
import { createLocalStorage } from '../server/storage/local.js';
import { createS3Storage } from '../server/storage/s3.js';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const force = args.has('--force');

const IMAGE_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };

async function main() {
  const local = createLocalStorage({ uploadDir: config.storage.uploadDir });
  const bucket = createS3Storage(config.storage.s3);

  // Every object key the database knows about, with the content type to set on the object.
  const { rows } = await query(`
    SELECT object_key AS key, mime_type AS type FROM media
    UNION
    SELECT avatar_key, NULL FROM users WHERE avatar_key IS NOT NULL
    ORDER BY key`);

  console.log(`${dryRun ? 'Dry run: ' : ''}${rows.length} objects referenced by the database`);
  console.log(`From ${config.storage.uploadDir}`);
  console.log(`To   ${config.storage.s3.endpoint || 'AWS S3'} / ${bucket.bucket}\n`);

  const result = { uploaded: 0, skipped: 0, missing: 0, failed: 0, bytes: 0 };

  for (const { key, type } of rows) {
    const file = local.localPath(key);
    const stat = await fs.stat(file).catch(() => null);
    if (!stat) {
      result.missing += 1;
      console.log(`  missing   ${key}  (not found in the upload folder)`);
      continue;
    }

    try {
      if (!force && (await bucket.exists(key))) {
        result.skipped += 1;
        console.log(`  exists    ${key}`);
        continue;
      }
      if (!dryRun) {
        const contentType = type || IMAGE_TYPES[path.extname(key).toLowerCase()] || 'application/octet-stream';
        await bucket.upload(key, file, { contentType });
      }
      result.uploaded += 1;
      result.bytes += stat.size;
      console.log(`  ${dryRun ? 'would upload' : 'uploaded '} ${key}  (${(stat.size / 1024).toFixed(0)} KB)`);
    } catch (err) {
      result.failed += 1;
      console.log(`  failed    ${key}  (${err.name}: ${err.message})`);
    }
  }

  const total = (result.bytes / 1024 / 1024).toFixed(2);
  console.log(
    `\n${dryRun ? 'Would upload' : 'Uploaded'} ${result.uploaded} (${total} MB), already in bucket ${result.skipped}, missing ${result.missing}, failed ${result.failed}.`,
  );

  if (result.missing || result.failed) {
    console.log('Some objects were not migrated. Fix the problems above and run the command again; finished objects are skipped.');
    process.exitCode = 1;
  } else if (!dryRun) {
    console.log('All media is in the bucket. Set STORAGE_DRIVER=s3 and restart the app. Local files were left in place.');
  }
}

main()
  .catch((err) => {
    console.error(`Migration failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
