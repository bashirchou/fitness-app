const crypto = require('node:crypto');
const { promisify } = require('node:util');

// Async scrypt runs on a worker thread, so hashing a password never blocks other requests.
const scrypt = promisify(crypto.scrypt);

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET must be set in production');
  return 'dev-only-secret';
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64)).toString('hex');
  return `${salt}:${hash}`;
}

async function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  if (!expected.length) return false;
  const actual = await scrypt(password, salt, expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

function signToken(userId) {
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function verifyToken(token) {
  const [payload, signature] = String(token).split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return claims.exp > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const match = /^Bearer (.+)$/.exec(req.get('authorization') || '');
  const claims = match && verifyToken(match[1]);
  if (!claims) return res.status(401).json({ error: 'unauthorized' });
  req.userId = claims.sub;
  next();
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken, requireAuth };
