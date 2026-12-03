const express = require('express');
const { pool } = require('../db');
const { HttpError, wrap, parseId } = require('../http');
const { avatarUrl } = require('../avatars');
const { publishMessage } = require('../realtime');

const router = express.Router();

const toMessage = (row, me) => ({
  id: String(row.id),
  fromMe: row.sender_id === me,
  body: row.body,
  createdAtIso: new Date(row.created_at).toISOString(),
});

router.get(
  '/conversations',
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (m.other_id)
              m.other_id AS user_id, u.username, u.avatar_url, m.body, m.created_at,
              (SELECT COUNT(*)::int FROM messages x
               WHERE x.sender_id = m.other_id AND x.recipient_id = $1 AND x.read_at IS NULL) AS unread
       FROM (SELECT *, CASE WHEN sender_id = $1 THEN recipient_id ELSE sender_id END AS other_id
             FROM messages WHERE sender_id = $1 OR recipient_id = $1) m
       JOIN users u ON u.id = m.other_id
       ORDER BY m.other_id, m.created_at DESC, m.id DESC`,
      [req.userId],
    );
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    res.json(
      rows.map((r) => ({
        userId: String(r.user_id),
        username: r.username,
        avatarUri: avatarUrl(req, r.avatar_url),
        lastMessage: r.body,
        lastAtIso: new Date(r.created_at).toISOString(),
        unread: r.unread,
      })),
    );
  }),
);

router.get(
  '/messages/:userId',
  wrap(async (req, res) => {
    const other = parseId(req.params.userId);
    await pool.query('UPDATE messages SET read_at = now() WHERE sender_id = $1 AND recipient_id = $2 AND read_at IS NULL', [other, req.userId]);
    const { rows } = await pool.query(
      `SELECT * FROM (
         SELECT id, sender_id, body, created_at FROM messages
         WHERE (sender_id = $1 AND recipient_id = $2) OR (sender_id = $2 AND recipient_id = $1)
         ORDER BY created_at DESC, id DESC LIMIT 200) recent
       ORDER BY created_at ASC, id ASC`,
      [req.userId, other],
    );
    res.json(rows.map((r) => toMessage(r, req.userId)));
  }),
);

router.post(
  '/messages/:userId',
  wrap(async (req, res) => {
    const other = parseId(req.params.userId);
    const body = typeof (req.body || {}).body === 'string' ? req.body.body.trim() : '';
    if (!body || body.length > 1000) throw new HttpError(400, 'message must be 1-1000 characters');
    if (other === req.userId) throw new HttpError(400, 'cannot message yourself');
    const exists = await pool.query('SELECT 1 FROM users WHERE id = $1', [other]);
    if (!exists.rowCount) throw new HttpError(404, 'user not found');
    const { rows } = await pool.query(
      'INSERT INTO messages (sender_id, recipient_id, body) VALUES ($1, $2, $3) RETURNING id, sender_id, body, created_at',
      [req.userId, other, body],
    );
    const message = toMessage(rows[0], req.userId);
    publishMessage(rows[0], req.userId, other);
    res.status(201).json(message);
  }),
);

module.exports = router;
