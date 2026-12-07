const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { HttpError } = require('./http');

// Profile pictures uploaded by users. Files live on disk (a Docker volume locally), never in the database;
// the database only keeps the file's path in users.avatar_url.

const MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Only paths we generated ourselves match this. Anything else (such as a Google photo URL) is left alone.
const OURS = /^\/avatars\/[0-9a-f]{32}\.(jpg|png|webp)$/;
const R2_STORED = /^r2:(.+)$/;

const avatarStorageMode = () => String(process.env.AVATAR_STORAGE || 'local').toLowerCase();

const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || 'uploads');

const r2PublicBase = () => {
  const raw = process.env.R2_PUBLIC_URL;
  if (!raw) throw new Error('R2_PUBLIC_URL is required when AVATAR_STORAGE=r2');
  return raw.replace(/\/$/, '');
};

const r2Client = (() => {
  let client;
  return () => {
    if (client) return client;
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    if (!accountId || !accessKeyId || !secretAccessKey) {
      throw new Error('R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are required when AVATAR_STORAGE=r2');
    }
    client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
    return client;
  };
})();

const r2Bucket = () => {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error('R2_BUCKET is required when AVATAR_STORAGE=r2');
  return bucket;
};

// Decides what a file really is from its first bytes. The name and the Content-Type the client sent
// are never trusted, so a text file renamed to .png is rejected.
function detectImageType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg' };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png' };
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return { ext: 'webp' };
  return null;
}

// Saves the image under a random name and returns its stored path, such as /avatars/3fa9...c1.jpg.
async function saveAvatarFile(buf) {
  const type = detectImageType(buf);
  if (!type) throw new HttpError(415, 'file is not a jpeg, png or webp image');
  const name = `${crypto.randomBytes(16).toString('hex')}.${type.ext}`;

  if (avatarStorageMode() === 'r2') {
    const key = `avatars/${name}`;
    await r2Client().send(
      new PutObjectCommand({
        Bucket: r2Bucket(),
        Key: key,
        Body: buf,
        ContentType: `image/${type.ext === 'jpg' ? 'jpeg' : type.ext}`,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return `r2:${key}`;
  }

  await fs.mkdir(uploadDir(), { recursive: true });
  await fs.writeFile(path.join(uploadDir(), name), buf, { flag: 'wx', mode: 0o644 });
  return `/avatars/${name}`;
}

async function deleteAvatarFile(stored) {
  const r2 = R2_STORED.exec(stored || '');
  if (r2) {
    await r2Client().send(
      new DeleteObjectCommand({
        Bucket: r2Bucket(),
        Key: r2[1],
      }),
    ).catch(() => {});
    return;
  }

  if (!OURS.test(stored || '')) return;
  await fs.unlink(path.join(uploadDir(), path.basename(stored))).catch(() => {});
}

// Turns what is stored into something the app can load. Our own files become a full address; anything
// else (a Google photo, or nothing) passes through unchanged.
function avatarUrl(req, stored) {
  if (!stored) return null;

  const r2 = R2_STORED.exec(stored);
  if (r2) {
    const base = r2PublicBase();
    return `${base}/${r2[1]}`;
  }

  if (!OURS.test(stored)) return stored;
  const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  return base.replace(/\/$/, '') + stored;
}

module.exports = { MAX_BYTES, IMAGE_TYPES, uploadDir, detectImageType, saveAvatarFile, deleteAvatarFile, avatarUrl };
