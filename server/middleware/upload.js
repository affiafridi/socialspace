import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
import { badRequest, HttpError } from '../lib/errors.js';

const TEMP_DIR = path.join(os.tmpdir(), 'socialspace-uploads');

const startsWith = (...bytes) => (buf) => bytes.every((byte, i) => buf[i] === byte);
const isZip = startsWith(0x50, 0x4b, 0x03, 0x04); // docx, xlsx and pptx are zip archives
const isText = (buf) => !buf.includes(0);

// Allowed upload types. The type is decided by the file extension, confirmed
// against the file's leading bytes, and the stored MIME type comes from this
// table rather than from the browser.
const FILE_TYPES = {
  '.jpg': { kind: 'image', mime: 'image/jpeg', matches: startsWith(0xff, 0xd8, 0xff) },
  '.jpeg': { kind: 'image', mime: 'image/jpeg', matches: startsWith(0xff, 0xd8, 0xff) },
  '.png': { kind: 'image', mime: 'image/png', matches: startsWith(0x89, 0x50, 0x4e, 0x47) },
  '.gif': { kind: 'image', mime: 'image/gif', matches: startsWith(0x47, 0x49, 0x46, 0x38) },
  '.webp': {
    kind: 'image',
    mime: 'image/webp',
    matches: (buf) => buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP',
  },
  '.mp4': { kind: 'video', mime: 'video/mp4', matches: (buf) => buf.toString('latin1', 4, 8) === 'ftyp' },
  '.webm': { kind: 'video', mime: 'video/webm', matches: startsWith(0x1a, 0x45, 0xdf, 0xa3) },
  '.pdf': { kind: 'document', mime: 'application/pdf', matches: (buf) => buf.toString('latin1', 0, 5) === '%PDF-' },
  '.docx': {
    kind: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    matches: isZip,
  },
  '.xlsx': {
    kind: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    matches: isZip,
  },
  '.pptx': {
    kind: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    matches: isZip,
  },
  '.txt': { kind: 'document', mime: 'text/plain; charset=utf-8', matches: isText },
  '.csv': { kind: 'document', mime: 'text/csv; charset=utf-8', matches: isText },
};

export const KIND_FOLDERS = { image: 'images', video: 'videos', document: 'documents' };
export const ACCEPTED_EXTENSIONS = Object.keys(FILE_TYPES);

const megabytes = (bytes) => `${Math.round(bytes / 1024 / 1024)} MB`;
const extensionOf = (name) => path.extname(name || '').toLowerCase();

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, done) => {
      fs.mkdir(TEMP_DIR, { recursive: true }).then(() => done(null, TEMP_DIR), done);
    },
    filename: (req, file, done) => done(null, crypto.randomUUID()),
  }),
  limits: {
    fileSize: Math.max(config.limits.image, config.limits.video, config.limits.document),
    files: config.limits.filesPerPost,
    fields: 10,
  },
  fileFilter: (req, file, done) => {
    if (FILE_TYPES[extensionOf(file.originalname)]) return done(null, true);
    done(new HttpError(400, `"${extensionOf(file.originalname) || 'This'}" files are not supported.`));
  },
});

// On an upload error multer has already removed its temp files.
export const postFiles = upload.array('files', config.limits.filesPerPost);
export const avatarFile = upload.single('avatar');

export async function discardUploads(files = []) {
  await Promise.all(files.map((file) => fs.unlink(file.path).catch(() => {})));
}

// Browsers send the name as UTF-8 but multer reads it as latin1.
function cleanName(name) {
  const decoded = Buffer.from(name || 'file', 'latin1').toString('utf8');
  const base = path.basename(decoded.replace(/\\/g, '/')).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (base || 'file').slice(0, 200);
}

async function readHead(filePath, length = 4096) {
  const handle = await fs.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buffer, 0, length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

// Validates files accepted by multer and assigns each a unique object key.
// Throws a 400 (after deleting the temp files) when any file fails a check.
export async function inspectUploads(files = [], { only, sizeLimit, folder } = {}) {
  try {
    const inspected = [];
    for (const file of files) {
      const ext = extensionOf(file.originalname);
      const type = FILE_TYPES[ext];
      const name = cleanName(file.originalname);

      if (!type) throw badRequest(`"${name}" is not a supported file type.`);
      if (only && type.kind !== only) throw badRequest(`"${name}" is not an ${only}.`);

      const limit = sizeLimit ?? config.limits[type.kind];
      if (file.size > limit) throw new HttpError(413, `"${name}" is larger than the ${megabytes(limit)} limit.`);
      if (file.size === 0) throw badRequest(`"${name}" is empty.`);
      if (!type.matches(await readHead(file.path))) {
        throw badRequest(`"${name}" does not look like a valid ${ext} file.`);
      }

      inspected.push({
        tempPath: file.path,
        kind: type.kind,
        mime: type.mime,
        size: file.size,
        originalName: name,
        key: `${folder || KIND_FOLDERS[type.kind]}/${crypto.randomUUID()}${ext === '.jpeg' ? '.jpg' : ext}`,
      });
    }
    return inspected;
  } catch (err) {
    await discardUploads(files);
    throw err;
  }
}
