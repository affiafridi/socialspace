import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;

const str = (value, fallback = '') => (value === undefined || value === '' ? fallback : value);
const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};
const bool = (value, fallback = false) =>
  value === undefined || value === '' ? fallback : ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
const mb = (value, fallback) => int(value, fallback) * 1024 * 1024;

const nodeEnv = str(env.NODE_ENV, 'development');
const isProd = nodeEnv === 'production';
const DEV_JWT_SECRET = 'dev-only-secret-change-me';

export const config = {
  root,
  env: nodeEnv,
  isProd,
  // Altare and most hosts provide PORT; the server always binds to HOST (0.0.0.0).
  port: int(env.PORT, 3000),
  host: str(env.HOST, '0.0.0.0'),
  // Behind a reverse proxy (any cloud host) the client IP comes from X-Forwarded-For.
  trustProxy: env.TRUST_PROXY === undefined || env.TRUST_PROXY === '' ? (isProd ? 1 : false) : int(env.TRUST_PROXY, 0),
  clientDist: path.join(root, 'client', 'dist'),

  db: {
    url: str(env.DATABASE_URL),
    host: str(env.DB_HOST, 'localhost'),
    port: int(env.DB_PORT, 5432),
    user: str(env.DB_USER, 'postgres'),
    password: str(env.DB_PASSWORD),
    name: str(env.DB_NAME, 'socialspace_db'),
    ssl: str(env.DATABASE_SSL).toLowerCase(), // disable | require | verify-full
    sslCa: str(env.DATABASE_SSL_CA), // path to a CA certificate (PEM)
    poolMax: int(env.DB_POOL_MAX, 10),
  },

  jwt: {
    secret: str(env.JWT_SECRET, DEV_JWT_SECRET),
    expiresIn: str(env.JWT_EXPIRES_IN, '7d'),
  },
  bcryptRounds: int(env.BCRYPT_ROUNDS, 10),

  storage: {
    driver: str(env.STORAGE_DRIVER, 'local').toLowerCase(), // local | s3
    uploadDir: path.resolve(root, str(env.UPLOAD_DIR, 'uploads')),
    s3: {
      // Names match the variables Altare injects when a U3 bucket is connected to an app.
      endpoint: str(env.S3_ENDPOINT, str(env.AWS_ENDPOINT_URL_S3)),
      region: str(env.S3_REGION, str(env.AWS_REGION, 'auto')),
      bucket: str(env.S3_BUCKET),
      accessKeyId: str(env.S3_ACCESS_KEY_ID, str(env.AWS_ACCESS_KEY_ID)),
      secretAccessKey: str(env.S3_SECRET_ACCESS_KEY, str(env.AWS_SECRET_ACCESS_KEY)),
      forcePathStyle: bool(env.S3_FORCE_PATH_STYLE, true),
      // Optional: public base URL of the bucket. When set, browsers load media straight from it.
      publicUrl: str(env.S3_PUBLIC_URL).replace(/\/+$/, ''),
    },
  },

  cache: {
    driver: str(env.CACHE_DRIVER, 'none').toLowerCase(), // none | memory | altare-kv
    ttlSeconds: Math.max(60, int(env.CACHE_TTL_SECONDS, 60)),
    kv: {
      url: str(env.KV_URL, 'https://kv.altare.global').replace(/\/+$/, ''),
      namespace: str(env.KV_NAMESPACE),
      token: str(env.KV_TOKEN),
    },
  },

  limits: {
    image: mb(env.MAX_IMAGE_MB, 5),
    video: mb(env.MAX_VIDEO_MB, 25),
    document: mb(env.MAX_DOCUMENT_MB, 10),
    avatar: mb(env.MAX_AVATAR_MB, 2),
    filesPerPost: int(env.MAX_FILES_PER_POST, 4),
    postLength: 2000,
    commentLength: 500,
    bioLength: 160,
  },
};

export function assertProductionConfig() {
  if (!isProd) return;
  if (config.jwt.secret === DEV_JWT_SECRET || config.jwt.secret.length < 32) {
    throw new Error('JWT_SECRET must be set to a random string of at least 32 characters in production.');
  }
}
