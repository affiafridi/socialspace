import { config } from '../config.js';
import { createMemoryCache } from './memory.js';
import { createAltareKvCache } from './altareKv.js';

// Optional cache. With CACHE_DRIVER=none (the default) every call is a no-op
// and the app reads straight from PostgreSQL. A cache outage is never fatal:
// errors are logged and treated as a miss.
function createProvider() {
  const { driver } = config.cache;
  if (driver === 'none' || driver === '') return null;
  if (driver === 'memory') return createMemoryCache();
  if (driver === 'altare-kv') return createAltareKvCache(config.cache.kv);
  throw new Error(`Unknown CACHE_DRIVER "${driver}". Use "none", "memory" or "altare-kv".`);
}

const provider = createProvider();
let lastWarning = 0;

function warn(action, err) {
  if (Date.now() - lastWarning < 30_000) return;
  lastWarning = Date.now();
  console.warn(`[cache] ${action} failed, continuing without cache: ${err.message}`);
}

export const cache = {
  driver: provider ? provider.driver : 'none',
  enabled: Boolean(provider),
  ttlSeconds: config.cache.ttlSeconds,

  async get(key) {
    if (!provider) return null;
    try {
      return await provider.get(key);
    } catch (err) {
      warn('read', err);
      return null;
    }
  },

  async set(key, value, ttlSeconds = config.cache.ttlSeconds) {
    if (!provider) return;
    try {
      await provider.set(key, value, ttlSeconds);
    } catch (err) {
      warn('write', err);
    }
  },

  async deleteByPrefix(prefix) {
    if (!provider) return;
    try {
      await provider.deleteByPrefix(prefix);
    } catch (err) {
      warn('invalidation', err);
    }
  },
};

export const FEED_PREFIX = 'feed:';

// Called after any change that alters what the feed shows:
// posts, comments, likes and profile details.
export const invalidateFeed = () => cache.deleteByPrefix(FEED_PREFIX);
