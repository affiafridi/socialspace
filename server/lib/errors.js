import multer from 'multer';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (message) => new HttpError(400, message);
export const unauthorized = (message = 'Sign in to continue.') => new HttpError(401, message);
export const forbidden = (message = 'You can only change your own content.') => new HttpError(403, message);
export const notFound = (message = 'Not found.') => new HttpError(404, message);

export function apiNotFound(req, res) {
  res.status(404).json({ error: 'This API route does not exist.' });
}

const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: 'That file is too large.',
  LIMIT_FILE_COUNT: 'Too many files attached.',
  LIMIT_UNEXPECTED_FILE: 'Too many files attached.',
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return res.destroy();

  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: MULTER_MESSAGES[err.code] || 'The upload could not be processed.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  // PostgreSQL: unique violation / invalid input for a column type
  if (err?.code === '23505') {
    return res.status(409).json({ error: 'That already exists.' });
  }
  if (err?.code === '22P02' || err?.code === '22003') {
    return res.status(400).json({ error: 'The request contains an invalid value.' });
  }

  console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
}
