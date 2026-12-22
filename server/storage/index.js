import { config } from '../config.js';
import { createLocalStorage } from './local.js';
import { createS3Storage } from './s3.js';

// The rest of the app only talks to this adapter:
//   save(key, tempFilePath, { contentType })   remove(key)   exists(key)   url(key)
// Switching STORAGE_DRIVER between "local" and "s3" needs no other code change,
// because the database stores object keys ("images/abc.jpg"), never full URLs.
export function createStorage(driver = config.storage.driver) {
  if (driver === 'local') return createLocalStorage({ uploadDir: config.storage.uploadDir });
  if (driver === 's3') return createS3Storage(config.storage.s3);
  throw new Error(`Unknown STORAGE_DRIVER "${driver}". Use "local" or "s3".`);
}

export const storage = createStorage();

const encodeKey = (key) => key.split('/').map(encodeURIComponent).join('/');

// The URL a browser should use for an object key.
export function mediaUrl(key) {
  if (!key) return null;
  if (storage.driver === 's3' && config.storage.s3.publicUrl) {
    return `${config.storage.s3.publicUrl}/${encodeKey(key)}`;
  }
  return `/media/${encodeKey(key)}`;
}

// Best-effort cleanup used after rows are deleted; a failed delete must not
// turn a successful request into an error.
export async function removeObjects(keys) {
  await Promise.all(
    keys.filter(Boolean).map((key) =>
      storage.remove(key).catch((err) => console.error(`[storage] could not delete ${key}:`, err.message)),
    ),
  );
}
