import { Router } from 'express';
import { query } from '../db.js';
import { forbidden, notFound } from '../lib/errors.js';
import { parseId } from '../lib/validate.js';
import { invalidateFeed } from '../cache/index.js';

const router = Router();

// A comment can be deleted by its author or by the owner of the post it is on.
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query(
    `SELECT c.user_id, p.user_id AS post_owner_id
       FROM comments c JOIN posts p ON p.id = c.post_id
      WHERE c.id = $1`,
    [id],
  );
  if (!rows[0]) throw notFound('This comment does not exist.');
  if (rows[0].user_id !== req.user.id && rows[0].post_owner_id !== req.user.id) {
    throw forbidden('You can only delete your own comments.');
  }

  await query('DELETE FROM comments WHERE id = $1', [id]);
  await invalidateFeed();
  res.status(204).end();
});

export default router;
