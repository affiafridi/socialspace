// In-process cache. Useful to see caching work locally without any service;
// it is per-process and is cleared on restart.
export function createMemoryCache({ maxEntries = 500 } = {}) {
  const entries = new Map();

  return {
    driver: 'memory',
    enabled: true,

    async get(key) {
      const entry = entries.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= Date.now()) {
        entries.delete(key);
        return null;
      }
      return entry.value;
    },

    async set(key, value, ttlSeconds) {
      if (entries.size >= maxEntries) entries.delete(entries.keys().next().value);
      entries.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    },

    async deleteByPrefix(prefix) {
      for (const key of entries.keys()) {
        if (key.startsWith(prefix)) entries.delete(key);
      }
    },
  };
}
