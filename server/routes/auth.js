import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';
import { query } from '../db.js';
import { badRequest, HttpError, unauthorized } from '../lib/errors.js';
import { text } from '../lib/validate.js';
import { mediaUrl } from '../storage/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

// Slows down password guessing.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Wait a few minutes and try again.' },
});

const USERNAME = /^[a-z0-9_]{3,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ACCOUNT_FIELDS = 'id, username, email, display_name, bio, avatar_key, created_at';

export function presentAccount(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    bio: row.bio,
    avatarUrl: mediaUrl(row.avatar_key),
    createdAt: row.created_at,
  };
}

router.post('/register', authLimiter, async (req, res) => {
  const body = req.body || {};
  const username = text(body.username, { field: 'Username', min: 1, max: 20 }).toLowerCase();
  const email = text(body.email, { field: 'Email', min: 1, max: 254 }).toLowerCase();
  const displayName = text(body.displayName, { field: 'Name', min: 1, max: 50 });
  const password = typeof body.password === 'string' ? body.password : '';

  if (!USERNAME.test(username)) {
    throw badRequest('Username must be 3–20 characters: lowercase letters, numbers and underscores.');
  }
  if (!EMAIL.test(email)) throw badRequest('Enter a valid email address.');
  if (password.length < 8) throw badRequest('Password must be at least 8 characters.');
  if (password.length > 72) throw badRequest('Password must be 72 characters or fewer.');

  const taken = await query('SELECT username, email FROM users WHERE username = $1 OR email = $2', [username, email]);
  if (taken.rows.some((row) => row.username === username)) throw new HttpError(409, 'That username is taken.');
  if (taken.rows.length) throw new HttpError(409, 'An account with that email already exists.');

  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
  const { rows } = await query(
    `INSERT INTO users (username, email, display_name, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING ${ACCOUNT_FIELDS}`,
    [username, email, displayName, passwordHash],
  );

  res.status(201).json({ token: signToken(rows[0]), user: presentAccount(rows[0]) });
});

router.post('/login', authLimiter, async (req, res) => {
  const body = req.body || {};
  const identifier = text(body.identifier, { field: 'Username or email', min: 1, max: 254 }).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  const { rows } = await query(
    `SELECT ${ACCOUNT_FIELDS}, password_hash FROM users WHERE username = $1 OR email = $1`,
    [identifier],
  );
  const user = rows[0];
  // Compare against a dummy hash when the user is unknown so both cases take similar time.
  const hash = user?.password_hash || '$2b$10$Ax7sFPDBFhrpkdWkahJlF.QjQ0H/SNyPcJJG1poSr0F8MnzWuVTgy';
  const matches = await bcrypt.compare(password, hash);
  if (!user || !matches) throw unauthorized('Incorrect username or password.');

  res.json({ token: signToken(user), user: presentAccount(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query(`SELECT ${ACCOUNT_FIELDS} FROM users WHERE id = $1`, [req.user.id]);
  res.json({ user: presentAccount(rows[0]) });
});

export default router;
