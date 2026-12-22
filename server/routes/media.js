import { pipeline } from 'node:stream/promises';
import express, { Router } from 'express';
import { config } from '../config.js';
import { query } from '../db.js';
import { notFound } from '../lib/errors.js';
import { parseId } from '../lib/validate.js';
import { storage } from '../storage/index.js';

// Media is publicly readable by URL (object keys are random), the same way a
// public bucket works. Uploading and deleting always require a signed-in owner.

const KEY_PATTERN = /^[a-z]+\/[A-Za-z0-9._-]+$/;

async function sendFromS3(req, res, key, { downloadName, contentType } = {}) {
  const object = await storage.get(key, { range: req.headers.range });
  if (!object) throw notFound('File not found.');
  if (object.rangeNotSatisfiable) return res.status(416).end();

  res.status(object.contentRange ? 206 : 200);
  res.set('Content-Type', contentType || object.contentType || 'application/octet-stream');
  res.set('Accept-Ranges', 'bytes');
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  if (object.contentLength !== undefined) res.set('Content-Length', String(object.contentLength));
  if (object.contentRange) res.set('Content-Range', object.contentRange);
  if (object.etag) res.set('ETag', object.etag);
  if (downloadName) res.attachment(downloadName);

  try {
    await pipeline(object.body, res);
  } catch (err) {
    // The browser closing a video stream early is normal.
    if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw err;
  }
}

// GET /media/<object key> — serves files for the active storage driver.
export function mediaFiles() {
  if (storage.driver === 'local') {
    // express.static handles Range requests, which video playback needs.
    return express.static(storage.uploadDir, {
      index: false,
      dotfiles: 'deny',
      fallthrough: true,
      maxAge: '365d',
      immutable: true,
    });
  }

  return async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let key;
    try {
      key = decodeURIComponent(req.path.replace(/^\/+/, ''));
    } catch {
      return next();
    }
    if (!KEY_PATTERN.test(key)) return next();

    // With a public bucket the browser normally goes there directly; this
    // redirect keeps older /media links working.
    if (config.storage.s3.publicUrl) return res.redirect(302, `${config.storage.s3.publicUrl}/${key}`);
    await sendFromS3(req, res, key);
  };
}

// GET /api/media/:id/download — sends an attachment with its original filename.
export const mediaApi = Router();

mediaApi.get('/:id/download', async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query('SELECT object_key, original_name, mime_type FROM media WHERE id = $1', [id]);
  const media = rows[0];
  if (!media) throw notFound('File not found.');

  if (storage.driver === 'local') {
    if (!(await storage.exists(media.object_key))) throw notFound('File not found.');
    res.type(media.mime_type);
    return res.download(storage.localPath(media.object_key), media.original_name);
  }
  await sendFromS3(req, res, media.object_key, { downloadName: media.original_name, contentType: media.mime_type });
});
