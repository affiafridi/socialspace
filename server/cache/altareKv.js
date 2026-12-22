// Altare KV provider, written against the REST reference at
// https://docs.altare.gg/kv/api (checked December 2026):
//
//   GET    {url}/v1/ns/{namespace}/values/{key}                   -> raw value, 404 when missing
//   PUT    {url}/v1/ns/{namespace}/values/{key}?expiration_ttl=N  -> N in seconds, minimum 60
//   GET    {url}/v1/ns/{namespace}/keys?prefix=&limit=&cursor=    -> { keys: [{ name }], list_complete, cursor }
//   POST   {url}/v1/ns/{namespace}/bulk/delete                    -> body: JSON array of keys
//
// Auth is "Authorization: Bearer <token>" with a read-and-write token for the
// namespace. {namespace} is the namespace ID (ns_…), not its name.
// Apps running on Altare can set KV_URL=http://172.18.0.1:7700 to skip the public internet.
const REQUEST_TIMEOUT_MS = 2500;
const MIN_TTL_SECONDS = 60;

export function createAltareKvCache({ url, namespace, token }) {
  if (!namespace || !token) {
    throw new Error('CACHE_DRIVER=altare-kv needs KV_NAMESPACE and KV_TOKEN to be set.');
  }

  const base = `${url}/v1/ns/${encodeURIComponent(namespace)}`;

  async function request(path, { method = 'GET', body, json } = {}) {
    const headers = { Authorization: `Bearer ${token}` };
    if (json) headers['Content-Type'] = 'application/json';
    return fetch(`${base}${path}`, {
      method,
      headers,
      body: json ? JSON.stringify(json) : body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  }

  async function fail(response, action) {
    const detail = await response.text().catch(() => '');
    throw new Error(`KV ${action} failed with ${response.status} ${detail.slice(0, 200)}`);
  }

  return {
    driver: 'altare-kv',
    enabled: true,

    async get(key) {
      const response = await request(`/values/${encodeURIComponent(key)}`);
      if (response.status === 404) return null;
      if (!response.ok) await fail(response, 'read');
      return JSON.parse(await response.text());
    },

    async set(key, value, ttlSeconds) {
      const ttl = Math.max(MIN_TTL_SECONDS, Math.floor(ttlSeconds));
      const response = await request(`/values/${encodeURIComponent(key)}?expiration_ttl=${ttl}`, {
        method: 'PUT',
        body: JSON.stringify(value),
      });
      if (!response.ok) await fail(response, 'write');
    },

    async deleteByPrefix(prefix) {
      let cursor = '';
      do {
        const params = new URLSearchParams({ prefix, limit: '1000' });
        if (cursor) params.set('cursor', cursor);
        const list = await request(`/keys?${params}`);
        if (!list.ok) await fail(list, 'list');
        const page = await list.json();

        const names = (page.keys || []).map((entry) => entry.name);
        if (names.length) {
          const removed = await request('/bulk/delete', { method: 'POST', json: names });
          if (!removed.ok) await fail(removed, 'delete');
        }
        cursor = page.list_complete ? '' : page.cursor || '';
      } while (cursor);
    },
  };
}
