import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { config } from '../config.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { clamp, parseId, text } from '../lib/validate.js';
import { decodeCursor, getPost, listPosts, presentPosts, presentUser } from '../lib/posts.js';
import { cache, FEED_PREFIX, invalidateFeed } from '../cache/index.js';
import { removeObjects, storage } from '../storage/index.js';
import { discardUploads, inspectUploads, postFiles } from '../middleware/upload.js';

const router = Router();

async function presentOne(id, viewerId) {
  const record = await getPost(id);
  if (!record) throw notFound('This post does not exist.');
  const [post] = await presentPosts([record], viewerId);
  return post;
}

async function ownedPost(id, userId) {
  const { rows } = await query('SELECT id, user_id, body FROM posts WHERE id = $1', [id]);
  if (!rows[0]) throw notFound('This post does not exist.');
  if (rows[0].user_id !== userId) throw forbidden('You can only change your own posts.');
  return rows[0];
}

async function likeCount(postId) {
  const { rows } = await query('SELECT count(*)::int AS count FROM likes WHERE post_id = $1', [postId]);
  return rows[0].count;
}

// ── Feed ────────────────────────────────────────────────────────────────────

// Each page of the feed is cached (when a cache is configured) in its
// viewer-independent form; the viewer's own likes are added per request.
router.get('/', async (req, res) => {
  const limit = clamp(req.query.limit, 1, 30, 10);
  const cursor = decodeCursor(req.query.cursor);
  const cacheKey = `${FEED_PREFIX}${limit}:${cursor ? `${cursor.ts}|${cursor.id}` : 'first'}`;

  let page = await cache.get(cacheKey);
  let cacheState = cache.enabled ? 'HIT' : 'BYPASS';
  if (!page) {
    page = await listPosts({ cursor, limit });
    if (cache.enabled) {
      cacheState = 'MISS';
      await cache.set(cacheKey, page);
    }
  }

  res.set('X-Cache', cacheState);
  res.json({ posts: await presentPosts(page.posts, req.user.id), nextCursor: page.nextCursor });
});

// ── Posts ───────────────────────────────────────────────────────────────────

router.post('/', postFiles, async (req, res) => {
  let body;
  try {
    body = text(req.body?.body, { field: 'Post', max: config.limits.postLength });
  } catch (err) {
    await discardUploads(req.files);
    throw err;
  }
  const files = await inspectUploads(req.files);
  if (!body && !files.length) throw badRequest('Write something or attach a file.');

  // Files go to storage first; if the database write fails they are removed again.
  const saved = [];
  try {
    for (const file of files) {
      await storage.save(file.key, file.tempPath, { contentType: file.mime });
      saved.push(file.key);
    }

    const postId = await withTransaction(async (client) => {
      const inserted = await client.query('INSERT INTO posts (user_id, body) VALUES ($1, $2) RETURNING id', [
        req.user.id,
        body,
      ]);
      const id = inserted.rows[0].id;
      for (const [position, file] of files.entries()) {
        await client.query(
          `INSERT INTO media (post_id, user_id, kind, object_key, original_name, mime_type, size_bytes, position)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [id, req.user.id, file.kind, file.key, file.originalName, file.mime, file.size, position],
        );
      }
      return id;
    });

    await invalidateFeed();
    res.status(201).json({ post: await presentOne(postId, req.user.id) });
  } catch (err) {
    await discardUploads(req.files);
    await removeObjects(saved);
    throw err;
  }
});

router.get('/:id', async (req, res) => {
  res.json({ post: await presentOne(parseId(req.params.id), req.user.id) });
});

router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const body = text(req.body?.body, { field: 'Post', max: config.limits.postLength });
  await ownedPost(id, req.user.id);

  if (!body) {
    const media = await query('SELECT 1 FROM media WHERE post_id = $1 LIMIT 1', [id]);
    if (!media.rows.length) throw badRequest('A post without attachments needs some text.');
  }

  await query('UPDATE posts SET body = $1 WHERE id = $2', [body, id]);
  await invalidateFeed();
  res.json({ post: await presentOne(id, req.user.id) });
});

router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  await ownedPost(id, req.user.id);

  const media = await query('SELECT object_key FROM media WHERE post_id = $1', [id]);
  await query('DELETE FROM posts WHERE id = $1', [id]); // media, comments and likes cascade
  await removeObjects(media.rows.map((row) => row.object_key));
  await invalidateFeed();
  res.status(204).end();
});

// ── Likes ───────────────────────────────────────────────────────────────────

router.put('/:id/like', async (req, res) => {
  const id = parseId(req.params.id);
  try {
    await query('INSERT INTO likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, req.user.id]);
  } catch (err) {
    if (err.code === '23503') throw notFound('This post does not exist.');
    throw err;
  }
  await invalidateFeed();
  res.json({ liked: true, likeCount: await likeCount(id) });
});

router.delete('/:id/like', async (req, res) => {
  const id = parseId(req.params.id);
  await query('DELETE FROM likes WHERE post_id = $1 AND user_id = $2', [id, req.user.id]);
  await invalidateFeed();
  res.json({ liked: false, likeCount: await likeCount(id) });
});

// ── Comments ────────────────────────────────────────────────────────────────

function presentComment(row, viewerId) {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    author: presentUser({ ...row, id: row.user_id }),
    canDelete: row.user_id === viewerId || row.post_owner_id === viewerId,
  };
}

const COMMENT_SELECT = `
  SELECT c.id, c.body, c.created_at, c.user_id, p.user_id AS post_owner_id,
         u.username, u.display_name, u.avatar_key
    FROM comments c
    JOIN users u ON u.id = c.user_id
    JOIN posts p ON p.id = c.post_id`;

router.get('/:id/comments', async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query(`${COMMENT_SELECT} WHERE c.post_id = $1 ORDER BY c.created_at, c.id LIMIT 200`, [id]);
  res.json({ comments: rows.map((row) => presentComment(row, req.user.id)) });
});

router.post('/:id/comments', async (req, res) => {
  const id = parseId(req.params.id);
  const body = text(req.body?.body, { field: 'Comment', min: 1, max: config.limits.commentLength });

  let inserted;
  try {
    inserted = await query('INSERT INTO comments (post_id, user_id, body) VALUES ($1, $2, $3) RETURNING id', [
      id,
      req.user.id,
      body,
    ]);
  } catch (err) {
    if (err.code === '23503') throw notFound('This post does not exist.');
    throw err;
  }

  const { rows } = await query(`${COMMENT_SELECT} WHERE c.id = $1`, [inserted.rows[0].id]);
  await invalidateFeed();
  res.status(201).json({ comment: presentComment(rows[0], req.user.id) });
});

export default router;
