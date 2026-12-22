const TOKEN_KEY = 'socialspace.token';

let token = readToken();
let onUnauthorized = () => {};

function readToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getToken() {
  return token;
}

// Only the session token is kept in the browser; all data comes from the API.
export function setToken(value) {
  token = value || '';
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable: the session lasts until the tab closes */
  }
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// request('/posts', { method: 'POST', body: {...} })      JSON body
// request('/posts', { method: 'POST', form: formData })   multipart upload
export async function request(path, { method = 'GET', body, form, signal } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    /* non-JSON response, handled below */
  }

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized();
    throw new ApiError(data?.error || `The server returned an error (${response.status}).`, response.status);
  }
  return data;
}

export const api = {
  login: (identifier, password) => request('/auth/login', { method: 'POST', body: { identifier, password } }),
  register: (details) => request('/auth/register', { method: 'POST', body: details }),
  me: () => request('/auth/me'),

  feed: (cursor) => request(`/posts${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`),
  createPost: (form) => request('/posts', { method: 'POST', form }),
  updatePost: (id, body) => request(`/posts/${id}`, { method: 'PATCH', body: { body } }),
  deletePost: (id) => request(`/posts/${id}`, { method: 'DELETE' }),
  like: (id) => request(`/posts/${id}/like`, { method: 'PUT' }),
  unlike: (id) => request(`/posts/${id}/like`, { method: 'DELETE' }),

  comments: (postId) => request(`/posts/${postId}/comments`),
  addComment: (postId, body) => request(`/posts/${postId}/comments`, { method: 'POST', body: { body } }),
  deleteComment: (id) => request(`/comments/${id}`, { method: 'DELETE' }),

  profile: (username) => request(`/users/${encodeURIComponent(username)}`),
  userPosts: (username, cursor) =>
    request(`/users/${encodeURIComponent(username)}/posts${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`),
  updateProfile: (details) => request('/users/me', { method: 'PATCH', body: details }),
  updateAvatar: (form) => request('/users/me/avatar', { method: 'PUT', form }),

  search: (q, signal) => request(`/search?q=${encodeURIComponent(q)}`, { signal }),
};
