const express = require('express');
const { pool } = require('../db');
const { HttpError, wrap, parseId } = require('../http');

const router = express.Router();
const LIFTS = { 'Bench Press': 'bench', Squat: 'squat', Deadlift: 'deadlift' };

const summary = (row) => ({
  userId: String(row.id),
  username: row.username,
  avatarUri: row.avatar_url,
  sport: row.sport,
});

router.get(
  '/users',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 50);
    const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const { rows } = await pool.query(
      `SELECT id, username, avatar_url, sport FROM users
       WHERE id <> $1 AND ($2 = '' OR username ILIKE $3) ORDER BY lower(username), username LIMIT 30`,
      [req.userId, q, pattern],
    );
    res.json(rows.map(summary));
  }),
);

router.get(
  '/users/:id',
  wrap(async (req, res) => {
    const id = req.params.id === 'me' ? req.userId : parseId(req.params.id);
    // The profile row and the PR lookup do not depend on each other, so run them together.
    const [{ rows }, best] = await Promise.all([
      pool.query(
        `SELECT u.id, u.username, u.avatar_url, u.sport, u.bio_tag, to_char(u.created_at, 'YYYY-MM-DD') AS joined,
                (SELECT COUNT(*)::int FROM follows WHERE followee_id = u.id) AS followers,
                (SELECT COUNT(*)::int FROM follows WHERE follower_id = u.id) AS following,
                EXISTS (SELECT 1 FROM follows WHERE follower_id = $2 AND followee_id = u.id) AS is_following
         FROM users u WHERE u.id = $1`,
        [id, req.userId],
      ),
      pool.query(
        `SELECT e.name, MAX(s.weight) AS best
         FROM workout_sets s
         JOIN workout_exercises we ON we.id = s.workout_exercise_id
         JOIN workouts w ON w.id = we.workout_id
         JOIN exercises e ON e.id = we.exercise_id
         WHERE w.user_id = $1 AND e.name = ANY($2::text[]) GROUP BY e.name`,
        [id, Object.keys(LIFTS)],
      ),
    ]);
    const u = rows[0];
    if (!u) throw new HttpError(404, 'user not found');

    const prs = { bench: 0, squat: 0, deadlift: 0 };
    for (const r of best.rows) prs[LIFTS[r.name]] = r.best;

    res.json({
      ...summary(u),
      bioTag: u.bio_tag,
      joinDateIso: u.joined,
      prs,
      followersCount: u.followers,
      followingCount: u.following,
      isFollowing: u.is_following,
      isMe: u.id === req.userId,
    });
  }),
);

router.post(
  '/users/:id/follow',
  wrap(async (req, res) => {
    const id = parseId(req.params.id);
    if (id === req.userId) throw new HttpError(400, 'cannot follow yourself');
    const exists = await pool.query('SELECT 1 FROM users WHERE id = $1', [id]);
    if (!exists.rowCount) throw new HttpError(404, 'user not found');
    const removed = await pool.query('DELETE FROM follows WHERE follower_id = $1 AND followee_id = $2', [req.userId, id]);
    if (removed.rowCount) return res.json({ isFollowing: false });
    await pool.query('INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.userId, id]);
    res.json({ isFollowing: true });
  }),
);

module.exports = router;
