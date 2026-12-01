const express = require('express');
const { pool } = require('../db');
const { HttpError, wrap, parseId } = require('../http');
const { MAX_BYTES, IMAGE_TYPES, saveAvatarFile, deleteAvatarFile, avatarUrl } = require('../avatars');

const router = express.Router();
const LIFTS = { 'Bench Press': 'bench', Squat: 'squat', Deadlift: 'deadlift' };
const SPORTS = ['Weightlifting', 'Powerlifting', 'Bodybuilding', 'CrossFit', 'Running', 'Cycling', 'Swimming', 'Yoga', 'Other'];

const summary = (req, row) => ({
  userId: String(row.id),
  username: row.username,
  avatarUri: avatarUrl(req, row.avatar_url),
  sport: row.sport,
});

// One profile as the app sees it. Used by the profile page and by every endpoint that edits a profile.
async function loadProfile(req, id) {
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

  return {
    ...summary(req, u),
    bioTag: u.bio_tag,
    joinDateIso: u.joined,
    prs,
    followersCount: u.followers,
    followingCount: u.following,
    isFollowing: u.is_following,
    isMe: u.id === req.userId,
  };
}

router.get('/sports', (req, res) => res.json(SPORTS));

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
    res.json(rows.map((row) => summary(req, row)));
  }),
);

// Edit your own text details. Only the fields you send are changed.
router.patch(
  '/users/me',
  wrap(async (req, res) => {
    const { username, sport, bioTag } = req.body || {};
    const changes = {};
    if (username !== undefined) {
      if (typeof username !== 'string' || !/^[A-Za-z0-9_]{2,24}$/.test(username)) {
        throw new HttpError(400, 'username must be 2-24 letters, numbers or underscores');
      }
      changes.username = username;
    }
    if (sport !== undefined) {
      if (!SPORTS.includes(sport)) throw new HttpError(400, 'unknown sport');
      changes.sport = sport;
    }
    if (bioTag !== undefined) {
      const about = typeof bioTag === 'string' ? bioTag.trim() : '';
      if (!about || about.length > 60) throw new HttpError(400, 'about must be 1-60 characters');
      changes.bio_tag = about;
    }
    const columns = Object.keys(changes);
    if (!columns.length) throw new HttpError(400, 'nothing to update');

    try {
      await pool.query(
        `UPDATE users SET ${columns.map((c, i) => `${c} = $${i + 1}`).join(', ')} WHERE id = $${columns.length + 1}`,
        [...columns.map((c) => changes[c]), req.userId],
      );
    } catch (err) {
      if (err.code === '23505') throw new HttpError(409, 'username already taken');
      throw err;
    }
    res.json(await loadProfile(req, req.userId));
  }),
);

// Upload your profile picture: the request body is the raw image (jpeg, png or webp, at most 2 MB).
router.put(
  '/users/me/avatar',
  express.raw({ type: IMAGE_TYPES, limit: MAX_BYTES }),
  wrap(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(415, 'send a jpeg, png or webp image');
    const stored = await saveAvatarFile(req.body);
    try {
      const { rows } = await pool.query('SELECT avatar_url FROM users WHERE id = $1', [req.userId]);
      await pool.query('UPDATE users SET avatar_url = $1 WHERE id = $2', [stored, req.userId]);
      await deleteAvatarFile(rows[0] && rows[0].avatar_url);
    } catch (err) {
      await deleteAvatarFile(stored);
      throw err;
    }
    res.json(await loadProfile(req, req.userId));
  }),
);

router.delete(
  '/users/me/avatar',
  wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT avatar_url FROM users WHERE id = $1', [req.userId]);
    await pool.query('UPDATE users SET avatar_url = NULL WHERE id = $1', [req.userId]);
    await deleteAvatarFile(rows[0] && rows[0].avatar_url);
    res.json(await loadProfile(req, req.userId));
  }),
);

router.get(
  '/users/:id',
  wrap(async (req, res) => {
    res.json(await loadProfile(req, req.params.id === 'me' ? req.userId : parseId(req.params.id)));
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
