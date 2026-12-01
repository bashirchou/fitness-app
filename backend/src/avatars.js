const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { HttpError } = require('./http');

// Profile pictures uploaded by users. Files live on disk (a Docker volume locally), never in the database;
// the database only keeps the file's path in users.avatar_url.

const MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Only paths we generated ourselves match this. Anything else (such as a Google photo URL) is left alone.
const OURS = /^\/avatars\/[0-9a-f]{32}\.(jpg|png|webp)$/;

const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || 'uploads');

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
  await fs.mkdir(uploadDir(), { recursive: true });
  const name = `${crypto.randomBytes(16).toString('hex')}.${type.ext}`;
  await fs.writeFile(path.join(uploadDir(), name), buf, { flag: 'wx', mode: 0o644 });
  return `/avatars/${name}`;
}

async function deleteAvatarFile(stored) {
  if (!OURS.test(stored || '')) return;
  await fs.unlink(path.join(uploadDir(), path.basename(stored))).catch(() => {});
}

// Turns what is stored into something the app can load. Our own files become a full address; anything
// else (a Google photo, or nothing) passes through unchanged.
function avatarUrl(req, stored) {
  if (!stored) return null;
  if (!OURS.test(stored)) return stored;
  const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  return base.replace(/\/$/, '') + stored;
}

module.exports = { MAX_BYTES, IMAGE_TYPES, uploadDir, detectImageType, saveAvatarFile, deleteAvatarFile, avatarUrl };
