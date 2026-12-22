import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';

// Works with any S3-compatible service (Altare U3, MinIO, R2, AWS S3 …).
// Altare U3 requires path-style addressing, which is the default here.
export function createS3Storage({ endpoint, region, bucket, accessKeyId, secretAccessKey, forcePathStyle }) {
  const missing = Object.entries({ S3_BUCKET: bucket, S3_ACCESS_KEY_ID: accessKeyId, S3_SECRET_ACCESS_KEY: secretAccessKey })
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) throw new Error(`STORAGE_DRIVER=s3 needs ${missing.join(', ')} to be set.`);

  const client = new S3Client({
    region,
    endpoint: endpoint || undefined,
    forcePathStyle,
    credentials: { accessKeyId, secretAccessKey },
    // Only send checksums when an operation requires them; several
    // S3-compatible services reject the newer default checksum headers.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  return {
    driver: 's3',
    bucket,

    // Uploads a file and leaves the source in place (used by the migration script).
    async upload(key, sourcePath, { contentType } = {}) {
      const { size } = await fs.stat(sourcePath);
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: createReadStream(sourcePath),
          ContentLength: size,
          ContentType: contentType || 'application/octet-stream',
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
    },

    // Same contract as the local driver: the temp file is consumed.
    async save(key, sourcePath, options) {
      await this.upload(key, sourcePath, options);
      await fs.unlink(sourcePath).catch(() => {});
    },

    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },

    async exists(key) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return true;
      } catch (err) {
        if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound') return false;
        throw err;
      }
    },

    // Returns a readable stream plus the headers needed to proxy the object,
    // including partial content for video seeking. Resolves to null when missing.
    async get(key, { range } = {}) {
      try {
        const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key, Range: range || undefined }));
        return {
          body: out.Body,
          contentType: out.ContentType,
          contentLength: out.ContentLength,
          contentRange: out.ContentRange,
          etag: out.ETag,
        };
      } catch (err) {
        const status = err?.$metadata?.httpStatusCode;
        if (status === 404 || err?.name === 'NoSuchKey') return null;
        if (status === 416) return { rangeNotSatisfiable: true };
        throw err;
      }
    },
  };
}
