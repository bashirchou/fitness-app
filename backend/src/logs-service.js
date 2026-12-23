const { pool } = require('./db');
const { HttpError, isIsoDate } = require('./http');
const { canonicalExerciseName } = require('./exercise-catalog');

const SELECT = `
  SELECT we.id, w.user_id, u.username, to_char(w.performed_on, 'YYYY-MM-DD') AS date_iso,
         e.name AS exercise_name, we.notes,
         COALESCE(
           json_agg(json_build_object('setNumber', s.set_number, 'weight', s.weight, 'reps', s.reps)
                    ORDER BY s.set_number) FILTER (WHERE s.id IS NOT NULL),
           '[]'::json) AS sets
  FROM workout_exercises we
  JOIN workouts w ON w.id = we.workout_id
  JOIN users u ON u.id = w.user_id
  JOIN exercises e ON e.id = we.exercise_id
  LEFT JOIN workout_sets s ON s.workout_exercise_id = we.id`;

const GROUP = `
  GROUP BY we.id, w.user_id, u.username, w.performed_on, e.name
  ORDER BY w.performed_on DESC, we.id DESC`;

const toLogEntry = (row) => ({
  id: String(row.id),
  userId: String(row.user_id),
  username: row.username,
  dateIso: row.date_iso,
  exerciseName: row.exercise_name,
  notes: row.notes,
  sets: row.sets,
});

async function fetchLogs(filters = {}, db = pool) {
  const { id, userId, excludeUserId, exercise, date, from, to, limit, offset, followedOnly, viewerId } = filters;
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };
  if (id) add('we.id = ?', id);
  if (userId) add('w.user_id = ?', userId);
  if (excludeUserId) add('w.user_id <> ?', excludeUserId);
  if (exercise) add('lower(e.name) = lower(?)', exercise);
  if (date) add('w.performed_on = ?', date);
  if (from) add('w.performed_on >= ?', from);
  if (to) add('w.performed_on <= ?', to);
  if (followedOnly && viewerId) {
    params.push(viewerId);
    where.push(`EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $${params.length} AND f.followee_id = w.user_id)`);
  }

  let sql = `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ${GROUP}`;
  if (limit) {
    params.push(limit, offset || 0);
    sql += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;
  }
  const { rows } = await db.query(sql, params);
  return rows.map(toLogEntry);
}

function validateLogInput(body) {
  const { exercise, date, notes, sets } = body || {};
  if (typeof exercise !== 'string' || !exercise.trim()) throw new HttpError(400, 'exercise is required');
  if (!isIsoDate(date)) throw new HttpError(400, 'date must be YYYY-MM-DD');
  if (notes != null && (typeof notes !== 'string' || notes.length > 500)) throw new HttpError(400, 'notes too long');
  if (!Array.isArray(sets) || sets.length < 1 || sets.length > 50) throw new HttpError(400, 'between 1 and 50 sets required');
  const cleanSets = sets.map((s) => {
    const weight = Number(s && s.weight);
    const reps = Number(s && s.reps);
    if (!s || (typeof s.weight !== 'number' && typeof s.weight !== 'string') ||
        (typeof s.weight === 'string' && !s.weight.trim()) || !(weight >= 0 && weight <= 2000)) {
      throw new HttpError(400, 'weight must be between 0 and 2000');
    }
    if (!Number.isInteger(reps) || reps < 1 || reps > 1000) throw new HttpError(400, 'reps must be a positive whole number');
    return { weight, reps };
  });
  return { exercise: exercise.trim(), date, notes: (notes && notes.trim()) || null, sets: cleanSets };
}

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Creates (or, with existingId, replaces) a log. Must run inside a transaction client.
async function saveLog(client, userId, input, existingId) {
  const canonicalName = canonicalExerciseName(input.exercise);
  if (!canonicalName) throw new HttpError(400, 'unknown exercise');
  input.exercise = canonicalName;

  const ex = await client.query(
    `INSERT INTO exercises (name, exercise_class, muscle_group)
     VALUES ($1, 'other', NULL)
     ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [canonicalName],
  );

  const workout = await client.query(
    `INSERT INTO workouts (user_id, performed_on) VALUES ($1, $2)
     ON CONFLICT (user_id, performed_on) DO UPDATE SET performed_on = EXCLUDED.performed_on
     RETURNING id`,
    [userId, input.date],
  );

  let logId = existingId;
  if (existingId) {
    await client.query('UPDATE workout_exercises SET workout_id = $1, exercise_id = $2, notes = $3 WHERE id = $4', [
      workout.rows[0].id,
      ex.rows[0].id,
      input.notes,
      existingId,
    ]);
    await client.query('DELETE FROM workout_sets WHERE workout_exercise_id = $1', [existingId]);
  } else {
    const created = await client.query(
      'INSERT INTO workout_exercises (workout_id, exercise_id, notes) VALUES ($1, $2, $3) RETURNING id',
      [workout.rows[0].id, ex.rows[0].id, input.notes],
    );
    logId = created.rows[0].id;
  }

  // One round trip for all sets instead of one INSERT per set.
  await client.query(
    `INSERT INTO workout_sets (workout_exercise_id, set_number, weight, reps)
     SELECT $1::int, t.n, t.weight, t.reps
     FROM unnest($2::float8[], $3::int[]) WITH ORDINALITY AS t(weight, reps, n)`,
    [logId, input.sets.map((s) => s.weight), input.sets.map((s) => s.reps)],
  );
  await removeEmptyWorkouts(client, userId);
  return logId;
}

async function removeEmptyWorkouts(client, userId) {
  await client.query(
    `DELETE FROM workouts w WHERE w.user_id = $1
     AND NOT EXISTS (SELECT 1 FROM workout_exercises we WHERE we.workout_id = w.id)`,
    [userId],
  );
}

async function logWorkoutHistory(client, userId, input) {
  if (!input || !isIsoDate(input.date)) throw new HttpError(400, 'date must be YYYY-MM-DD');
  if (!Array.isArray(input.exercises) || input.exercises.length < 1 || input.exercises.length > 50) {
    throw new HttpError(400, 'between 1 and 50 exercises required');
  }

  const ids = [];
  for (const exercise of input.exercises) {
    const exerciseInput = validateLogInput({
      exercise: exercise.exercise || exercise.exerciseName,
      date: input.date,
      notes: exercise.notes,
      sets: exercise.sets,
    });
    ids.push(await saveLog(client, userId, exerciseInput));
  }
  return ids;
}

module.exports = { fetchLogs, validateLogInput, withTransaction, saveLog, removeEmptyWorkouts, logWorkoutHistory };
