const express = require('express');
const { pool } = require('../db');
const { HttpError, wrap, parseId } = require('../http');
const { MAX_BYTES, IMAGE_TYPES, saveAvatarFile, deleteAvatarFile, avatarUrl } = require('../avatars');

const router = express.Router();
const LIFTS = { 'Bench Press': 'bench', Squat: 'squat', Deadlift: 'deadlift' };
const SPORTS = ['Weightlifting', 'Powerlifting', 'Bodybuilding', 'CrossFit', 'Running', 'Cycling', 'Swimming', 'Yoga', 'Other'];
const AVATAR_CHANGES_PER_DAY = Math.max(1, Number(process.env.AVATAR_CHANGES_PER_DAY || 5));
const VISIBILITIES = ['public', 'followers', 'private'];

const summary = (req, row) => ({
  userId: String(row.id),
  username: row.username,
  avatarUri: avatarUrl(req, row.avatar_url),
  sport: row.sport,
});

async function assertAvatarChangeAllowed(client, userId) {
  await client.query('SELECT pg_advisory_xact_lock($1)', [Number(userId)]);
  const { rows } = await client.query(
    `SELECT COUNT(*)::int AS used
     FROM avatar_change_events
     WHERE user_id = $1 AND created_at >= now() - interval '24 hours'`,
    [userId],
  );
  const used = rows[0] ? rows[0].used : 0;
  if (used >= AVATAR_CHANGES_PER_DAY) {
    throw new HttpError(429, `avatar change limit reached (${AVATAR_CHANGES_PER_DAY} per 24 hours)`);
  }
}

// One profile as the app sees it. Used by the profile page and by every endpoint that edits a profile.
async function loadProfile(req, id) {
  const [{ rows }, best] = await Promise.all([
    pool.query(
      `SELECT u.id, u.username, u.avatar_url, u.sport, u.bio_tag, u.height, u.weight, u.age,
              u.visibility, u.profile_visibility, u.age_visibility,
              to_char(u.created_at, 'YYYY-MM-DD') AS joined,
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

  const isMe = u.id === req.userId;
  if (!await canViewAccount(req.userId, u.id, u.visibility, u.is_following)) {
    throw new HttpError(404, 'user not found');
  }

  const fieldVisibility = u.profile_visibility || {};
  const prs = { bench: 0, squat: 0, deadlift: 0 };
  for (const r of best.rows) prs[LIFTS[r.name]] = r.best;

  const viewField = (key, level) => canViewField(req.userId, u.id, isMe, level, u.is_following);
  const result = {
    ...summary(req, u),
    joinDateIso: viewField('joinDate', fieldVisibility.joinDate || 'public') ? u.joined : null,
    prs: viewField('prs', fieldVisibility.prs || 'public') ? prs : { bench: null, squat: null, deadlift: null },
    weight: viewField('weight', fieldVisibility.weight || 'public') ? u.weight : null,
    height: viewField('height', fieldVisibility.height || 'public') ? u.height : null,
    age: viewField('age', u.age_visibility || 'public') ? u.age : null,
    bioTag: viewField('bioTag', fieldVisibility.bioTag || 'public') ? u.bio_tag : null,
    sport: viewField('sport', fieldVisibility.sport || 'public') ? u.sport : null,
    avatarUri: viewField('avatar', fieldVisibility.avatar || 'public') ? avatarUrl(req, u.avatar_url) : null,
    followersCount: u.followers,
    followingCount: u.following,
    isFollowing: u.is_following,
    isMe,
    visibility: u.visibility,
    fieldVisibility: isMe ? { ...fieldVisibility, age: u.age_visibility } : undefined,
    username: viewField('username', fieldVisibility.username || 'public') ? u.username : 'Hidden user',
  };
  return result;
}

router.get('/sports', (req, res) => res.json(SPORTS));

router.get(
  '/users',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 50);
    const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const { rows } = await pool.query(
      `SELECT id, username, avatar_url, sport FROM users
       WHERE id <> $1 AND visibility <> 'private' AND ($2 = '' OR username ILIKE $3) ORDER BY lower(username), username LIMIT 30`,
      [req.userId, q, pattern],
    );
    res.json(rows.map((row) => summary(req, row)));
  }),
);

// Edit your own text details. Only the fields you send are changed.
router.patch(
  '/users/me',
  wrap(async (req, res) => {
    const { username, sport, bioTag, weight, height, age, visibility, profileVisibility, fieldVisibility } = req.body || {};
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
      if (typeof bioTag !== 'string' || !bioTag.trim() || bioTag.trim().length > 60) {
        throw new HttpError(400, 'about must be 1-60 characters');
      }
      changes.bio_tag = bioTag.trim();
    }
    if (weight !== undefined) {
      if (typeof weight !== 'string' || !weight.trim()) throw new HttpError(400, 'weight must be a non-empty string');
      changes.weight = weight.trim();
    }
    if (height !== undefined) {
      if (typeof height !== 'string' || !height.trim()) throw new HttpError(400, 'height must be a non-empty string');
      changes.height = height.trim();
    }
    if (age !== undefined) {
      if (typeof age !== 'string' || !age.trim()) throw new HttpError(400, 'age must be a non-empty string');
      changes.age = age.trim();
    }
    if (visibility !== undefined) {
      if (!VISIBILITIES.includes(visibility)) throw new HttpError(400, 'invalid account visibility');
      changes.visibility = visibility;
    }

    const fieldMap = profileVisibility !== undefined ? profileVisibility : fieldVisibility;
    if (fieldMap !== undefined) {
      if (typeof fieldMap !== 'object' || Array.isArray(fieldMap)) {
        throw new HttpError(400, 'profile visibility must be an object');
      }
      const allowed = ['joinDate', 'prs', 'weight', 'height', 'bioTag', 'sport', 'avatar', 'username'];
      for (const [key, value] of Object.entries(fieldMap)) {
        if (key === 'age') {
          if (!VISIBILITIES.includes(value)) throw new HttpError(400, 'invalid age visibility');
          changes.age_visibility = value;
        } else {
          if (!allowed.includes(key)) throw new HttpError(400, `invalid profile visibility field: ${key}`);
          if (!VISIBILITIES.includes(value)) throw new HttpError(400, `invalid visibility value for ${key}`);
          changes.profile_visibility = { ...(changes.profile_visibility || {}), [key]: value };
        }
      }
    }

    if (fieldMap && Object.prototype.hasOwnProperty.call(fieldMap, 'age')) {
      // age has its own column for backward compatibility and simple querying
    }

    if (!Object.keys(changes).length) throw new HttpError(400, 'nothing to update');

    const entries = Object.entries(changes);
    if (changes.profile_visibility) {
      const current = await pool.query('SELECT profile_visibility FROM users WHERE id = $1', [req.userId]);
      changes.profile_visibility = { ...(current.rows[0]?.profile_visibility || {}), ...changes.profile_visibility };
    }
    const columnNames = entries.map(([key]) => key);
    try {
      await pool.query(
        `UPDATE users SET ${columnNames.map((c, i) => `${c} = $${i + 1}`).join(', ')} WHERE id = $${columnNames.length + 1}`,
        [...columnNames.map((c) => changes[c]), req.userId],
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
    const client = await pool.connect();
    let previousAvatar = null;
    try {
      await client.query('BEGIN');
      await assertAvatarChangeAllowed(client, req.userId);
      const { rows } = await client.query('SELECT avatar_url FROM users WHERE id = $1 FOR UPDATE', [req.userId]);
      previousAvatar = rows[0] && rows[0].avatar_url;
      await client.query('UPDATE users SET avatar_url = $1 WHERE id = $2', [stored, req.userId]);
      await client.query('INSERT INTO avatar_change_events (user_id, action) VALUES ($1, $2)', [req.userId, 'set']);
      await client.query('COMMIT');
      await deleteAvatarFile(previousAvatar);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      await deleteAvatarFile(stored);
      throw err;
    } finally {
      client.release();
    }
    res.json(await loadProfile(req, req.userId));
  }),
);

router.delete(
  '/users/me/avatar',
  wrap(async (req, res) => {
    const client = await pool.connect();
    let previousAvatar = null;
    try {
      await client.query('BEGIN');
      const { rows } = await client.query('SELECT avatar_url FROM users WHERE id = $1 FOR UPDATE', [req.userId]);
      previousAvatar = rows[0] && rows[0].avatar_url;
      if (previousAvatar) {
        await assertAvatarChangeAllowed(client, req.userId);
        await client.query('UPDATE users SET avatar_url = NULL WHERE id = $1', [req.userId]);
        await client.query('INSERT INTO avatar_change_events (user_id, action) VALUES ($1, $2)', [req.userId, 'remove']);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    await deleteAvatarFile(previousAvatar);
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

// Authorization helpers
async function canViewAccount(viewerId, targetId, targetVisibility, isFollowing) {
  if (viewerId === targetId) return true;
  if (targetVisibility === 'public') return true;
  if (targetVisibility === 'followers') return Boolean(isFollowing);
  return false;
}

function canViewField(viewerId, targetId, isMe, level, isFollowing) {
  if (isMe || viewerId === targetId) return true;
  if (level === 'public') return true;
  if (level === 'followers') return Boolean(isFollowing);
  return false;
}

module.exports = router;
