// Copies the demo files from db/seed-media/ into the local upload folder.
//   npm run media:seed            copy files that are missing
//   npm run media:seed -- --force overwrite existing files
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from '../server/config.js';

const FOLDERS = ['profiles', 'images', 'videos', 'documents'];

export async function copySeedMedia({ force = false } = {}) {
  const source = path.join(config.root, 'db', 'seed-media');
  const target = config.storage.uploadDir;
  let copied = 0;
  let skipped = 0;

  for (const folder of FOLDERS) {
    await fs.mkdir(path.join(target, folder), { recursive: true });
    const files = await fs.readdir(path.join(source, folder)).catch(() => []);
    for (const file of files) {
      const destination = path.join(target, folder, file);
      const exists = await fs.access(destination).then(() => true, () => false);
      if (exists && !force) {
        skipped += 1;
        continue;
      }
      await fs.copyFile(path.join(source, folder, file), destination);
      copied += 1;
    }
  }
  return { copied, skipped, target };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await copySeedMedia({ force: process.argv.includes('--force') });
  console.log(`Demo media: ${result.copied} copied, ${result.skipped} already present in ${result.target}`);
}
