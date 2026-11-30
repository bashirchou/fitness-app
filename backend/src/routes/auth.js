const express = require('express');
const { pool } = require('../db');
const { hashPassword, verifyPassword, signToken } = require('../auth');
const { HttpError, wrap } = require('../http');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (row) => ({ id: String(row.id), email: row.email, username: row.username });

let dummyHash;
const getDummyHash = () => (dummyHash ||= hashPassword('not-a-real-password'));

function validateCredentials({ email, password }) {
  if (typeof email !== 'string' || !EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'valid email required');
  if (typeof password !== 'string' || password.length < 6 || password.length > 200) throw new HttpError(400, 'password must be at least 6 characters');
}

router.post(
  '/signup',
  wrap(async (req, res) => {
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
    const passwordOk = await verifyPassword(password, rows[0] ? rows[0].password_hash : await getDummyHash());
    if (!rows[0] || !passwordOk) throw new HttpError(401, 'invalid email or password');
    res.json({ token: signToken(rows[0].id), user: publicUser(rows[0]) });
  }),
);

module.exports = router;
