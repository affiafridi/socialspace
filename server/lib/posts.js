import { query } from '../db.js';
import { mediaUrl } from '../storage/index.js';
import { badRequest } from './errors.js';

// Viewer-independent post data. This is the shape stored in the feed cache:
// it holds object keys, and URLs are added when the response is built.
const POST_SELECT = `
  SELECT
    p.id,
    p.body,
    p.created_at,
    (p.updated_at > p.created_at) AS edited,
    to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_ts,
    u.id AS author_id,
    u.username AS author_username,
    u.display_name AS author_display_name,
    u.avatar_key AS author_avatar_key,
    (SELECT count(*)::int FROM likes l WHERE l.post_id = p.id) AS like_count,
    (SELECT count(*)::int FROM comments c WHERE c.post_id = p.id) AS comment_count,
    COALESCE(
      (SELECT json_agg(
                json_build_object(
                  'id', m.id, 'kind', m.kind, 'key', m.object_key,
                  'name', m.original_name, 'mime', m.mime_type, 'size', m.size_bytes
                ) ORDER BY m.position, m.id)
         FROM media m WHERE m.post_id = p.id),
      '[]'::json
    ) AS media
  FROM posts p
  JOIN users u ON u.id = p.user_id`;

function toRecord(row) {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    edited: row.edited,
    cursorTs: row.cursor_ts,
    author: {
      id: row.author_id,
      username: row.author_username,
      displayName: row.author_display_name,
      avatarKey: row.author_avatar_key,
    },
    likeCount: row.like_count,
    commentCount: row.comment_count,
    media: row.media,
  };
}

export function encodeCursor(record) {
  return Buffer.from(`${record.cursorTs}|${record.id}`).toString('base64url');
}

export function decodeCursor(value) {
  if (!value) return null;
  const [ts, id] = Buffer.from(String(value), 'base64url').toString('utf8').split('|');
  if (!ts || Number.isNaN(Date.parse(ts)) || !/^\d{1,10}$/.test(id || '')) throw badRequest('Invalid cursor.');
  return { ts, id: Number(id) };
}

// Newest first, keyset-paginated on (created_at, id).
export async function listPosts({ authorId, search, cursor, limit }) {
  const where = [];
  const params = [];

  if (authorId) {
    params.push(authorId);
    where.push(`p.user_id = $${params.length}`);
  }
  if (search) {
    // Matches the post text or the name of an attached file.
    params.push(search);
    where.push(
      `(p.body ILIKE $${params.length} OR EXISTS (
          SELECT 1 FROM media sm WHERE sm.post_id = p.id AND sm.original_name ILIKE $${params.length}))`,
    );
  }
  if (cursor) {
    params.push(cursor.ts, cursor.id);
    where.push(`(p.created_at, p.id) < ($${params.length - 1}::timestamptz, $${params.length}::int)`);
  }
  params.push(limit + 1);

  const { rows } = await query(
    `${POST_SELECT}
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT $${params.length}`,
    params,
  );

  const records = rows.slice(0, limit).map(toRecord);
  const nextCursor = rows.length > limit ? encodeCursor(records[records.length - 1]) : null;
  return { posts: records, nextCursor };
}

export async function getPost(id) {
  const { rows } = await query(`${POST_SELECT} WHERE p.id = $1`, [id]);
  return rows[0] ? toRecord(rows[0]) : null;
}

export function presentUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName ?? user.display_name,
    avatarUrl: mediaUrl(user.avatarKey ?? user.avatar_key),
  };
}

function presentPost(record, viewerId, likedIds) {
  return {
    id: record.id,
    body: record.body,
    createdAt: record.createdAt,
    edited: record.edited,
    author: presentUser(record.author),
    likeCount: record.likeCount,
    commentCount: record.commentCount,
    likedByMe: likedIds.has(record.id),
    isMine: record.author.id === viewerId,
    media: record.media.map((item) => ({
      id: item.id,
      kind: item.kind,
      name: item.name,
      mime: item.mime,
      size: item.size,
      url: mediaUrl(item.key),
      downloadUrl: `/api/media/${item.id}/download`,
    })),
  };
}

// Adds what depends on the signed-in user (their likes, ownership) and the
// storage driver (URLs) to cached or freshly loaded records.
export async function presentPosts(records, viewerId) {
  if (!records.length) return [];
  const { rows } = await query('SELECT post_id FROM likes WHERE user_id = $1 AND post_id = ANY($2::int[])', [
    viewerId,
    records.map((record) => record.id),
  ]);
  const likedIds = new Set(rows.map((row) => row.post_id));
  return records.map((record) => presentPost(record, viewerId, likedIds));
}
