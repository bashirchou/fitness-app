const crypto = require('node:crypto');
const express = require('express');
const { pool } = require('../db');
const { hashPassword, verifyPassword, signToken } = require('../auth');
const { HttpError, wrap } = require('../http');
const { verifyGoogleToken } = require('../google');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (row) => ({ id: String(row.id), email: row.email, username: row.username });

let dummyHash;
const getDummyHash = () => (dummyHash ||= hashPassword('not-a-real-password'));

function validateCredentials({ email, password }) {
  if (typeof email !== 'string' || !EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'valid email required');
  if (typeof password !== 'string' || password.length < 6 || password.length > 200) throw new HttpError(400, 'password must be at least 6 characters');
}

const SIGN_UP_ENABLED = process.env.SIGN_UP_ENABLED === 'true';

function secretMatches(provided) {
  const secret = process.env.ADMIN_CREATE_USER_SECRET;
  if (!secret || typeof provided !== 'string') return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.post(
  '/signup',
  wrap(async (req, res) => {
    if (!SIGN_UP_ENABLED) throw new HttpError(403, 'sign up is disabled');
    const body = req.body || {};
    validateCredentials(body);
    const email = body.email.trim().toLowerCase();
    let username = body.username;
    if (username !== undefined && !/^[A-Za-z0-9_]{2,24}$/.test(username)) {
      throw new HttpError(400, 'username must be 2-24 letters, numbers or underscores');
    }
    const generated = username === undefined;
    const base = username || email.split('@')[0].replace(/[^A-Za-z0-9_]/g, '').slice(0, 20) || 'lifter';
    const hash = await hashPassword(body.password);

    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = attempt === 0 ? base : `${base}${Math.floor(Math.random() * 900 + 100)}`;
      try {
        const { rows } = await pool.query(
          'INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3) RETURNING id, email, username',
          [email, candidate, hash],
        );
        return res.status(201).json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
      } catch (err) {
        if (err.code !== '23505') throw err;
        const usernameClash = String(err.constraint).includes('username');
        if (!(generated && usernameClash)) throw new HttpError(409, 'email or username already taken');
      }
    }
    throw new HttpError(409, 'could not pick a username, please provide one');
  }),
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'email and password required');
    const { rows } = await pool.query('SELECT id, email, username, password_hash FROM users WHERE email = $1', [email.trim().toLowerCase()]);
    // Unknown emails still pay for one hash check, so response time does not reveal which emails exist.
    // Google-only accounts have no password hash; they also get the dummy check so nothing differs in timing.
    const passwordOk = await verifyPassword(password, (rows[0] && rows[0].password_hash) || (await getDummyHash()));
    if (!rows[0] || !passwordOk) throw new HttpError(401, 'invalid email or password');
    res.json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
  }),
);

// "Continue with Google": the app sends the ID token Google gave it; we verify it, then log in or create the user.
router.post(
  '/google',
  wrap(async (req, res) => {
    const { idToken } = req.body || {};
    if (typeof idToken !== 'string' || !idToken || idToken.length > 5000) throw new HttpError(400, 'idToken is required');
    const google = await verifyGoogleToken(idToken);

    const findByGoogle = () => pool.query('SELECT id, email, username FROM users WHERE google_sub = $1', [google.sub]);
    const known = await findByGoogle();
    if (known.rows[0]) return res.json({ token: signToken(known.rows[0].id), user: publicUser(known.rows[0]) });
    if (!SIGN_UP_ENABLED) throw new HttpError(403, 'sign up is disabled');

    const clean = (s) => s.replace(/[^A-Za-z0-9_]/g, '').slice(0, 20);
    const base = clean(google.name || '') || clean(google.email.split('@')[0]) || 'lifter';
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = attempt === 0 ? base : `${base}${Math.floor(Math.random() * 900 + 100)}`;
      try {
        const { rows } = await pool.query(
          'INSERT INTO users (email, username, google_sub, avatar_url) VALUES ($1, $2, $3, $4) RETURNING id, email, username',
          [google.email, candidate, google.sub, google.picture],
        );
        return res.status(201).json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
      } catch (err) {
        if (err.code !== '23505') throw err;
        // Two requests for the same Google user at once: the other one created the account, so use it.
        const raced = await findByGoogle();
        if (raced.rows[0]) return res.json({ token: signToken(raced.rows[0].id), user: publicUser(raced.rows[0]) });
        // Never merge into an existing password account: its email was never verified, so merging
        // would let someone pre-register another person's email and keep access after they sign in.
        if (String(err.constraint).includes('email')) throw new HttpError(409, 'this email already has a password account');
        // otherwise the username was taken: try another
      }
    }
    throw new HttpError(409, 'could not pick a username');
  }),
);

// Admin can create users by posting to /admin/users with a JSON body like:
// { "email": "...", "password": "...", "username": "..." }
// The request must include X-Admin-Secret matching ADMIN_CREATE_USER_SECRET.
router.post(
  '/admin/users',
  wrap(async (req, res) => {
    if (!secretMatches(req.get('x-admin-secret'))) throw new HttpError(403, 'forbidden');

    const body = req.body || {};
    validateCredentials(body);
    const email = body.email.trim().toLowerCase();

    let username = body.username;
    if (username !== undefined && !/^[A-Za-z0-9_]{2,24}$/.test(username)) {
      throw new HttpError(400, 'username must be 2-24 letters, numbers or underscores');
    }

    const base = username || email.split('@')[0].replace(/[^A-Za-z0-9_]/g, '').slice(0, 20) || 'lifter';
    const hash = await hashPassword(body.password);

    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = attempt === 0 ? base : `${base}${Math.floor(Math.random() * 900 + 100)}`;
      try {
        const { rows } = await pool.query(
          'INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3) RETURNING id, email, username',
          [email, candidate, hash],
        );
        return res.status(201).json({ user: publicUser(rows[0]) });
      } catch (err) {
        if (err.code !== '23505') throw err;
        if (username !== undefined) throw new HttpError(409, 'email or username already taken');
      }
    }
    throw new HttpError(409, 'could not pick a username');
  }),
);

module.exports = router;
