import { badRequest, notFound } from './errors.js';

export function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw notFound();
  return id;
}

export function text(value, { field, min = 0, max }) {
  if (value !== undefined && value !== null && typeof value !== 'string') throw badRequest(`${field} must be text.`);
  const trimmed = (value || '').replace(/\r\n/g, '\n').trim();
  if (trimmed.length < min) throw badRequest(min === 1 ? `${field} is required.` : `${field} must be at least ${min} characters.`);
  if (trimmed.length > max) throw badRequest(`${field} must be ${max} characters or fewer.`);
  return trimmed;
}

export function clamp(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Escapes LIKE wildcards so user input is matched literally.
export const likePattern = (term) => `%${term.replace(/[\\%_]/g, '\\$&')}%`;
