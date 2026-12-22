import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db.js';
import { unauthorized } from '../lib/errors.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user.id) }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
}

// Requires a valid "Authorization: Bearer <token>" header and loads the user,
// so a token for an account that no longer exists is rejected.
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret);
  } catch {
    throw unauthorized('Your session has expired. Sign in again.');
  }

  const id = Number.parseInt(payload.sub, 10);
  if (!Number.isInteger(id)) throw unauthorized();

  const { rows } = await query('SELECT id, username FROM users WHERE id = $1', [id]);
  if (!rows[0]) throw unauthorized('Your session has expired. Sign in again.');

  req.user = rows[0];
  next();
}
