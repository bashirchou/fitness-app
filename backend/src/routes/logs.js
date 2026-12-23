const express = require('express');
const { pool } = require('../db');
const { HttpError, wrap, parsePaging, parseId, isIsoDate } = require('../http');
const { fetchLogs, validateLogInput, withTransaction, saveLog, removeEmptyWorkouts } = require('../logs-service');

const router = express.Router();

const targetUser = (req) => (req.query.userId && req.query.userId !== 'me' ? parseId(req.query.userId) : req.userId);

router.get(
  '/exercises',
  wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT name, exercise_class FROM exercises ORDER BY id');
    res.json(rows.map((r) => ({ name: r.name, exercise_class: r.exercise_class })));
  }),
);

router.get(
  '/logs',
  wrap(async (req, res) => {
    const { exercise, date, from, to } = req.query;
    for (const d of [date, from, to]) if (d !== undefined && !isIsoDate(d)) throw new HttpError(400, 'dates must be YYYY-MM-DD');
    res.json(await fetchLogs({ userId: targetUser(req), exercise, date, from, to, viewerId: req.userId }));
  }),
);

router.get(
  '/logs/dates',
  wrap(async (req, res) => {
    const { page, pageSize, offset } = parsePaging(req.query, 6);
    const userId = targetUser(req);
    const exercise = req.query.exercise || null;
    const startDate = req.query.start_date || null;
    const endDate = req.query.end_date || null;

    for (const d of [startDate, endDate]) {
      if (d !== null && !isIsoDate(d)) throw new HttpError(400, 'dates must be YYYY-MM-DD');
    }
    if (startDate && endDate && startDate >= endDate) {
      throw new HttpError(400, 'start_date must be before end_date');
    }

    const filter = `FROM workouts w
      JOIN users u ON u.id = w.user_id
      WHERE w.user_id = $1
        AND (w.user_id = $7 OR (u.visibility = 'public' OR (u.visibility = 'followers' AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $7 AND f.followee_id = w.user_id))))
        AND EXISTS (
          SELECT 1 FROM workout_exercises ve
          JOIN exercises ee ON ee.id = ve.exercise_id
          WHERE ve.workout_id = w.id
            AND ($2::text IS NULL OR lower(ee.name) = lower($2))
            AND (ve.visibility = 'public' OR (ve.visibility = 'followers' AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $7 AND f.followee_id = w.user_id)) OR w.user_id = $7)
        )
        AND ($3::date IS NULL OR w.performed_on >= $3::date)
        AND ($4::date IS NULL OR w.performed_on < $4::date)`;

    const baseParams = [userId, exercise, startDate, endDate, pageSize, offset, req.userId];

    const [total, { rows }] = await Promise.all([
      pool.query(
        `SELECT COUNT(DISTINCT w.performed_on)::int AS n ${filter}`,
        baseParams,
      ),
      pool.query(
        `SELECT DISTINCT to_char(w.performed_on, 'YYYY-MM-DD') AS date_iso
         ${filter}
         ORDER BY date_iso DESC
         LIMIT $5 OFFSET $6`,
        baseParams,
      ),
    ]);

    res.json({
      items: rows.map((row) => row.date_iso),
      page,
      pageCount: Math.max(1, Math.ceil(total.rows[0].n / pageSize)),
    });
  }),
);


router.post(
  '/logs',
  wrap(async (req, res) => {
    const input = validateLogInput(req.body);
    const id = await withTransaction((client) => saveLog(client, req.userId, input));
    res.status(201).json((await fetchLogs({ id, viewerId: req.userId }))[0]);
  }),
);

async function requireOwnLog(req) {
  const id = parseId(req.params.id);
  const { rows } = await pool.query(
    'SELECT w.user_id FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id WHERE we.id = $1',
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'log not found');
  if (rows[0].user_id !== req.userId) throw new HttpError(403, 'not your log');
  return id;
}

router.get(
  '/logs/:id',
  wrap(async (req, res) => {
    const id = await requireOwnLog(req);
    res.json((await fetchLogs({ id, viewerId: req.userId }))[0]);
  }),
);

router.put(
  '/logs/:id',
  wrap(async (req, res) => {
    const id = await requireOwnLog(req);
    const input = validateLogInput(req.body);
    await withTransaction((client) => saveLog(client, req.userId, input, id));
    res.json((await fetchLogs({ id, viewerId: req.userId }))[0]);
  }),
);

router.delete(
  '/logs/:id',
  wrap(async (req, res) => {
    const id = await requireOwnLog(req);
    await withTransaction(async (client) => {
      await client.query('DELETE FROM workout_exercises WHERE id = $1', [id]);
      await removeEmptyWorkouts(client, req.userId);
    });
    res.status(204).end();
  }),
);

router.get(
  '/feed',
  wrap(async (req, res) => {
    const { page, pageSize, offset } = parsePaging(req.query, 10);
    const [total, items] = await Promise.all([
      pool.query(
        'SELECT COUNT(*)::int AS n FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id JOIN users u ON u.id = w.user_id WHERE w.user_id <> $1 AND (w.user_id = $1 OR (u.visibility = \'public\' OR (u.visibility = \'followers\' AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followee_id = w.user_id)))) AND (we.visibility = \'public\' OR (we.visibility = \'followers\' AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followee_id = w.user_id)))',
        [req.userId],
      ),
      fetchLogs({ excludeUserId: req.userId, limit: pageSize, offset, viewerId: req.userId }),
    ]);
    res.json({ items, page, pageCount: Math.max(1, Math.ceil(total.rows[0].n / pageSize)) });
  }),
);

router.delete(
  '/logs/date/:date',
  wrap(async (req, res) => {
    const date = req.params.date;
    if (!isIsoDate(date)) throw new HttpError(400, 'date must be YYYY-MM-DD');

    await withTransaction(async (client) => {
      await client.query(
        `DELETE FROM workout_exercises we
         USING workouts w
         WHERE we.workout_id = w.id
           AND w.user_id = $1
           AND w.performed_on = $2`,
        [req.userId, date],
      );
      await removeEmptyWorkouts(client, req.userId);
    });
    res.status(204).end();
  }),
);

module.exports = router;
