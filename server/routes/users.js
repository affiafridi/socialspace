import { Router } from 'express';
import { query } from '../db.js';
import { config } from '../config.js';
import { badRequest, notFound } from '../lib/errors.js';
import { clamp, text } from '../lib/validate.js';
import { decodeCursor, listPosts, presentPosts } from '../lib/posts.js';
import { invalidateFeed } from '../cache/index.js';
import { mediaUrl, removeObjects, storage } from '../storage/index.js';
import { avatarFile, discardUploads, inspectUploads } from '../middleware/upload.js';
import { presentAccount } from './auth.js';

const router = Router();

const ACCOUNT_FIELDS = 'id, username, email, display_name, bio, avatar_key, created_at';

// Update the signed-in user's name and bio.
router.patch('/me', async (req, res) => {
  const body = req.body || {};
  const displayName = text(body.displayName, { field: 'Name', min: 1, max: 50 });
  const bio = text(body.bio, { field: 'Bio', max: config.limits.bioLength });

  const { rows } = await query(
    `UPDATE users SET display_name = $1, bio = $2 WHERE id = $3 RETURNING ${ACCOUNT_FIELDS}`,
    [displayName, bio, req.user.id],
  );
  await invalidateFeed();
  res.json({ user: presentAccount(rows[0]) });
});

// Replace the signed-in user's profile picture.
router.put('/me/avatar', avatarFile, async (req, res) => {
  if (!req.file) throw badRequest('Choose an image to upload.');
  const [file] = await inspectUploads([req.file], {
    only: 'image',
    sizeLimit: config.limits.avatar,
    folder: 'profiles',
  });

  const before = await query('SELECT avatar_key FROM users WHERE id = $1', [req.user.id]);
  try {
    await storage.save(file.key, file.tempPath, { contentType: file.mime });
  } catch (err) {
    await discardUploads([req.file]);
    throw err;
  }

  let rows;
  try {
    ({ rows } = await query(`UPDATE users SET avatar_key = $1 WHERE id = $2 RETURNING ${ACCOUNT_FIELDS}`, [
      file.key,
      req.user.id,
    ]));
  } catch (err) {
    await removeObjects([file.key]);
    throw err;
  }

  await removeObjects([before.rows[0]?.avatar_key]);
  await invalidateFeed();
  res.json({ user: presentAccount(rows[0]) });
});

async function findProfile(username) {
  const { rows } = await query(
    `SELECT u.id, u.username, u.display_name, u.bio, u.avatar_key, u.created_at,
            (SELECT count(*)::int FROM posts p WHERE p.user_id = u.id) AS post_count
       FROM users u
      WHERE u.username = $1`,
    [String(username).toLowerCase()],
  );
  return rows[0];
}

router.get('/:username', async (req, res) => {
  const profile = await findProfile(req.params.username);
  if (!profile) throw notFound('This profile does not exist.');

  res.json({
    user: {
      id: profile.id,
      username: profile.username,
      displayName: profile.display_name,
      bio: profile.bio,
      avatarUrl: mediaUrl(profile.avatar_key),
      createdAt: profile.created_at,
      postCount: profile.post_count,
      isMe: profile.id === req.user.id,
    },
  });
});

router.get('/:username/posts', async (req, res) => {
  const profile = await findProfile(req.params.username);
  if (!profile) throw notFound('This profile does not exist.');

  const page = await listPosts({
    authorId: profile.id,
    cursor: decodeCursor(req.query.cursor),
    limit: clamp(req.query.limit, 1, 30, 10),
  });
  res.json({ posts: await presentPosts(page.posts, req.user.id), nextCursor: page.nextCursor });
});

export default router;
