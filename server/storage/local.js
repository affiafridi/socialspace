import fs from 'node:fs/promises';
import path from 'node:path';

// Stores objects as files under UPLOAD_DIR. The object key is the relative
// path, e.g. "images/3f1c….jpg" -> uploads/images/3f1c….jpg
export function createLocalStorage({ uploadDir }) {
  const resolve = (key) => {
    const target = path.resolve(uploadDir, key);
    if (!target.startsWith(uploadDir + path.sep)) throw new Error(`Invalid object key: ${key}`);
    return target;
  };

  return {
    driver: 'local',
    uploadDir,

    async save(key, sourcePath) {
      const target = resolve(key);
      await fs.mkdir(path.dirname(target), { recursive: true });
      try {
        await fs.rename(sourcePath, target);
      } catch (err) {
        if (err.code !== 'EXDEV') throw err; // temp dir on another drive: copy instead
        await fs.copyFile(sourcePath, target);
        await fs.unlink(sourcePath).catch(() => {});
      }
    },

    async remove(key) {
      await fs.rm(resolve(key), { force: true });
    },

    async exists(key) {
      try {
        await fs.access(resolve(key));
        return true;
      } catch {
        return false;
      }
    },

    localPath: resolve,
  };
}
