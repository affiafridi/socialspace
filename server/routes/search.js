import { Router } from 'express';
import { query } from '../db.js';
import { likePattern } from '../lib/validate.js';
import { listPosts, presentPosts } from '../lib/posts.js';
import { mediaUrl } from '../storage/index.js';

const router = Router();

// GET /api/search?q=term -> matching people (username or name) and posts (text).
router.get('/', async (req, res) => {
  const term = String(req.query.q || '').trim().replace(/^@/, '').slice(0, 80);
  if (term.length < 2) return res.json({ users: [], posts: [] });

  const pattern = likePattern(term);
  const [users, page] = await Promise.all([
    query(
      `SELECT id, username, display_name, bio, avatar_key
         FROM users
        WHERE username ILIKE $1 OR display_name ILIKE $1
        ORDER BY (username = lower($2)) DESC, display_name
        LIMIT 10`,
      [pattern, term],
    ),
    listPosts({ search: pattern, limit: 20 }),
  ]);

  res.json({
    users: users.rows.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      bio: row.bio,
      avatarUrl: mediaUrl(row.avatar_key),
    })),
    posts: await presentPosts(page.posts, req.user.id),
  });
});

export default router;
