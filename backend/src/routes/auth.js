const crypto = require('node:crypto');
const express = require('express');
const { pool } = require('../db');
const { hashPassword, verifyPassword, signToken } = require('../auth');
const { HttpError, wrap } = require('../http');
const { verifyGoogleToken } = require('../google');
const { sendPasswordResetEmail, sendSignupConfirmationEmail } = require('../email');
const { avatarUrl } = require('../avatars');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TOKEN_TTL_MINUTES = 15;
const VERIFY_TOKEN_TTL_HOURS = 24;
const RESET_COOLDOWN_MINUTES = 10;
const RESET_DAILY_LIMIT = 5;
const FORGOT_IP_PER_MINUTE_LIMIT = 5;
const FORGOT_IP_PER_HOUR_LIMIT = 30;
const VERIFY_COOLDOWN_MINUTES = 2;
const VERIFY_DAILY_LIMIT = 10;
const VERIFY_IP_PER_MINUTE_LIMIT = 5;
const VERIFY_IP_PER_HOUR_LIMIT = 30;

const publicUser = (req, row) => ({ id: String(row.id), email: row.email, username: row.username, avatarUri: avatarUrl(req, row.avatar_url) });

let dummyHash;
const getDummyHash = () => (dummyHash ||= hashPassword('not-a-real-password'));

function randomToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function hashOpaqueToken(token) {
  const secret = process.env.AUTH_SECRET || 'dev-only-secret';
  return crypto.createHash('sha256').update(token).update('|').update(secret).digest('hex');
}

function clientIp(req) {
  const forwarded = req.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0].trim();
    if (first) return first;
  }
  return req.ip || 'unknown';
}

async function shouldThrottleForgotByIp(ip) {
  return shouldThrottleByIp('forgot_password', ip, FORGOT_IP_PER_MINUTE_LIMIT, FORGOT_IP_PER_HOUR_LIMIT);
}

async function shouldThrottleByIp(eventType, ip, perMinuteLimit, perHourLimit) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE created_at >= now() - interval '1 minute')::int AS m1,
       COUNT(*) FILTER (WHERE created_at >= now() - interval '1 hour')::int AS h1
     FROM auth_request_events
     WHERE event_type = $1 AND ip_addr = $2`,
    [eventType, ip],
  );
  const m1 = rows[0] ? rows[0].m1 : 0;
  const h1 = rows[0] ? rows[0].h1 : 0;
  return m1 >= perMinuteLimit || h1 >= perHourLimit;
}

async function canSendAnotherReset(userId) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE created_at >= now() - ($2 || ' minutes')::interval)::int AS recent,
       COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')::int AS daily
     FROM password_reset_tokens
     WHERE user_id = $1`,
    [userId, RESET_COOLDOWN_MINUTES],
  );
  const recent = rows[0] ? rows[0].recent : 0;
  const daily = rows[0] ? rows[0].daily : 0;
  return recent === 0 && daily < RESET_DAILY_LIMIT;
}

async function canSendAnotherVerification(userId) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE created_at >= now() - ($2 || ' minutes')::interval)::int AS recent,
       COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')::int AS daily
     FROM email_verification_tokens
     WHERE user_id = $1`,
    [userId, VERIFY_COOLDOWN_MINUTES],
  );
  const recent = rows[0] ? rows[0].recent : 0;
  const daily = rows[0] ? rows[0].daily : 0;
  return recent === 0 && daily < VERIFY_DAILY_LIMIT;
}

async function createEmailVerificationToken(client, userId) {
  const { rows: userRows } = await client.query('SELECT email_confirmed_at FROM users WHERE id = $1 FOR UPDATE', [userId]);
  if (userRows[0] && userRows[0].email_confirmed_at) return null;

  const rawToken = randomToken();
  const tokenHash = hashOpaqueToken(rawToken);
  await client.query('UPDATE email_verification_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [userId]);
  await client.query(
    `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, now() + ($3 || ' hours')::interval)`,
    [userId, tokenHash, VERIFY_TOKEN_TTL_HOURS],
  );
  return rawToken;
}

function validateCredentials({ email, password }) {
  if (typeof email !== 'string' || !EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'valid email required');
  if (typeof password !== 'string' || password.length < 6 || password.length > 200) throw new HttpError(400, 'password must be at least 6 characters');
}

function normalizeEmail(rawEmail) {
  if (typeof rawEmail !== 'string' || !EMAIL_RE.test(rawEmail) || rawEmail.length > 254) {
    throw new HttpError(400, 'valid email required');
  }
  return rawEmail.trim().toLowerCase();
}

async function issueVerificationEmail(userId, email) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const verifyToken = await createEmailVerificationToken(client, userId);
    await client.query('COMMIT');
    if (!verifyToken) return false;
    try {
      await sendSignupConfirmationEmail({ to: email, token: verifyToken });
    } catch (mailErr) {
      console.error('signup confirmation email failed', mailErr);
    }
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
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
    const email = normalizeEmail(body.email);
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
          'INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3) RETURNING id, email, username, avatar_url',
          [email, candidate, hash],
        );
        await issueVerificationEmail(rows[0].id, rows[0].email);
        return res.status(201).json({
          ok: true,
          user: publicUser(req, rows[0]),
          message: 'Account created. Please confirm your email before logging in.',
        });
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
  '/resend-confirmation',
  wrap(async (req, res) => {
    const ip = clientIp(req);
    await pool.query('INSERT INTO auth_request_events (event_type, ip_addr) VALUES ($1, $2)', ['resend_confirmation', ip]);
    if (await shouldThrottleByIp('resend_confirmation', ip, VERIFY_IP_PER_MINUTE_LIMIT, VERIFY_IP_PER_HOUR_LIMIT)) {
      return res.status(429).json({ error: 'too many verification requests, try again later' });
    }

    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const { rows } = await pool.query('SELECT id, email, email_confirmed_at FROM users WHERE email = $1 AND password_hash IS NOT NULL', [email]);

    if (rows[0] && !rows[0].email_confirmed_at) {
      if (await canSendAnotherVerification(rows[0].id)) {
        await issueVerificationEmail(rows[0].id, rows[0].email);
      }
    } else {
      // Keep timing roughly consistent even when the email does not exist.
      hashOpaqueToken(randomToken());
    }

    res.json({ ok: true, message: 'If this account is pending verification, we sent a confirmation email.' });
  }),
);

router.post(
  '/forgot-password',
  wrap(async (req, res) => {
    const ip = clientIp(req);
    await pool.query('INSERT INTO auth_request_events (event_type, ip_addr) VALUES ($1, $2)', ['forgot_password', ip]);
    if (await shouldThrottleForgotByIp(ip)) {
      return res.status(429).json({ error: 'too many reset requests, try again later' });
    }

    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const { rows } = await pool.query('SELECT id, email FROM users WHERE email = $1 AND password_hash IS NOT NULL', [email]);

    if (rows[0]) {
      if (await canSendAnotherReset(rows[0].id)) {
        const rawToken = randomToken();
        const tokenHash = hashOpaqueToken(rawToken);
        await pool.query('UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [rows[0].id]);
        await pool.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
           VALUES ($1, $2, now() + ($3 || ' minutes')::interval)`,
          [rows[0].id, tokenHash, RESET_TOKEN_TTL_MINUTES],
        );
        try {
          await sendPasswordResetEmail({ to: rows[0].email, token: rawToken });
        } catch (mailErr) {
          console.error('password reset email failed', mailErr);
        }
      }
    } else {
      // Keep timing roughly consistent even when the email does not exist.
      hashOpaqueToken(randomToken());
    }

    res.json({ ok: true, message: 'If an account exists for this email, we sent reset instructions.' });
  }),
);

router.post(
  '/reset-password',
  wrap(async (req, res) => {
    const body = req.body || {};
    if (typeof body.token !== 'string' || body.token.length < 20) throw new HttpError(400, 'invalid token');
    if (typeof body.password !== 'string' || body.password.length < 6 || body.password.length > 200) {
      throw new HttpError(400, 'password must be at least 6 characters');
    }

    const tokenHash = hashOpaqueToken(body.token);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT id, user_id, used_at, expires_at
         FROM password_reset_tokens
         WHERE token_hash = $1
         ORDER BY created_at DESC
         LIMIT 1
         FOR UPDATE`,
        [tokenHash],
      );
      const record = rows[0];
      const expired = !record || record.used_at || new Date(record.expires_at).getTime() <= Date.now();
      if (expired) throw new HttpError(400, 'invalid or expired token');

      const newHash = await hashPassword(body.password);
      await client.query('UPDATE users SET password_hash = $1, email_confirmed_at = COALESCE(email_confirmed_at, now()) WHERE id = $2', [newHash, record.user_id]);
      await client.query('UPDATE password_reset_tokens SET used_at = now() WHERE id = $1', [record.id]);
      await client.query('UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [record.user_id]);
      await client.query('COMMIT');
      res.json({ ok: true });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }),
);

router.post(
  '/confirm-email',
  wrap(async (req, res) => {
    const body = req.body || {};
    if (typeof body.token !== 'string' || body.token.length < 20) throw new HttpError(400, 'invalid token');

    const tokenHash = hashOpaqueToken(body.token);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT id, user_id, used_at, expires_at
         FROM email_verification_tokens
         WHERE token_hash = $1
         ORDER BY created_at DESC
         LIMIT 1
         FOR UPDATE`,
        [tokenHash],
      );
      const record = rows[0];
      const invalid = !record || record.used_at || new Date(record.expires_at).getTime() <= Date.now();
      if (invalid) throw new HttpError(400, 'invalid or expired token');

      await client.query('UPDATE users SET email_confirmed_at = now() WHERE id = $1', [record.user_id]);
      await client.query('UPDATE email_verification_tokens SET used_at = now() WHERE id = $1', [record.id]);
      await client.query('UPDATE email_verification_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [record.user_id]);
      await client.query('COMMIT');
      res.json({ ok: true });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }),
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'email and password required');
    const normalizedEmail = email.trim().toLowerCase();
    const { rows } = await pool.query('SELECT id, email, username, avatar_url, password_hash, email_confirmed_at FROM users WHERE email = $1', [normalizedEmail]);
    // Unknown emails still pay for one hash check, so response time does not reveal which emails exist.
    // Google-only accounts have no password hash; they also get the dummy check so nothing differs in timing.
    const passwordOk = await verifyPassword(password, (rows[0] && rows[0].password_hash) || (await getDummyHash()));
    if (!rows[0] || !passwordOk) throw new HttpError(401, 'invalid email or password');
    if (!rows[0].email_confirmed_at) {
      const ip = clientIp(req);
      await pool.query('INSERT INTO auth_request_events (event_type, ip_addr) VALUES ($1, $2)', ['resend_confirmation', ip]);
      if (!(await shouldThrottleByIp('resend_confirmation', ip, VERIFY_IP_PER_MINUTE_LIMIT, VERIFY_IP_PER_HOUR_LIMIT)) && (await canSendAnotherVerification(rows[0].id))) {
        await issueVerificationEmail(rows[0].id, rows[0].email);
      }
      throw new HttpError(403, 'please confirm your email before logging in');
    }
    res.json({ token: signToken(rows[0].id), user: publicUser(req, rows[0]) });
  }),
);

// "Continue with Google": the app sends the ID token Google gave it; we verify it, then log in or create the user.
router.post(
  '/google',
  wrap(async (req, res) => {
    const { idToken } = req.body || {};
    if (typeof idToken !== 'string' || !idToken || idToken.length > 5000) throw new HttpError(400, 'idToken is required');
    const google = await verifyGoogleToken(idToken);

    const findByGoogle = () => pool.query('SELECT id, email, username, avatar_url FROM users WHERE google_sub = $1', [google.sub]);
    const known = await findByGoogle();
    if (known.rows[0]) return res.json({ token: signToken(known.rows[0].id), user: publicUser(req, known.rows[0]) });
    if (!SIGN_UP_ENABLED) throw new HttpError(403, 'sign up is disabled');

    const clean = (s) => s.replace(/[^A-Za-z0-9_]/g, '').slice(0, 20);
    const base = clean(google.name || '') || clean(google.email.split('@')[0]) || 'lifter';
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = attempt === 0 ? base : `${base}${Math.floor(Math.random() * 900 + 100)}`;
      try {
        const { rows } = await pool.query(
          'INSERT INTO users (email, username, google_sub, avatar_url, email_confirmed_at) VALUES ($1, $2, $3, $4, now()) RETURNING id, email, username, avatar_url',
          [google.email, candidate, google.sub, google.picture],
        );
        return res.status(201).json({ token: signToken(rows[0].id), user: publicUser(req, rows[0]) });
      } catch (err) {
        if (err.code !== '23505') throw err;
        // Two requests for the same Google user at once: the other one created the account, so use it.
        const raced = await findByGoogle();
        if (raced.rows[0]) return res.json({ token: signToken(raced.rows[0].id), user: publicUser(req, raced.rows[0]) });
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
    const email = normalizeEmail(body.email);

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
          'INSERT INTO users (email, username, password_hash, email_confirmed_at) VALUES ($1, $2, $3, now()) RETURNING id, email, username, avatar_url',
          [email, candidate, hash],
        );
        return res.status(201).json({ user: publicUser(req, rows[0]) });
      } catch (err) {
        if (err.code !== '23505') throw err;
        if (username !== undefined) throw new HttpError(409, 'email or username already taken');
      }
    }
    throw new HttpError(409, 'could not pick a username');
  }),
);

// Admin can delete users by posting to /admin/users with a DELETE body like:
// { "email": "..." }
// The request must include X-Admin-Secret matching ADMIN_CREATE_USER_SECRET.
router.delete(
  '/admin/users',
  wrap(async (req, res) => {
    if (!secretMatches(req.get('x-admin-secret'))) throw new HttpError(403, 'forbidden');

    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const { rowCount } = await pool.query('DELETE FROM users WHERE email = $1', [email]);
    res.json({ ok: true, deleted: rowCount > 0 });
  }),
);

module.exports = router;
