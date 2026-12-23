const { pool } = require('./db');
const { seedDemoData } = require('./seed');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  height VARCHAR(20),
  weight VARCHAR(20),
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  sport TEXT NOT NULL DEFAULT 'Weightlifting',
  bio_tag TEXT NOT NULL DEFAULT 'Tracking workouts',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  google_sub TEXT,
  email_confirmed_at TIMESTAMPTZ,
  visibility TEXT NOT NULL DEFAULT 'public',
  profile_visibility JSONB NOT NULL DEFAULT '{"avatar":"public","bioTag":"public","sport":"public","weight":"public","height":"public","joinDate":"public","prs":"public"}'::jsonb,
  age TEXT,
  age_visibility TEXT NOT NULL DEFAULT 'public'
);
CREATE TABLE IF NOT EXISTS exercises (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  exercise_class TEXT NOT NULL DEFAULT 'other',
  muscle_group TEXT
);
CREATE TABLE IF NOT EXISTS workouts (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  performed_on DATE NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'public',
  UNIQUE (user_id, performed_on)
);
CREATE TABLE IF NOT EXISTS workout_exercises (
  id SERIAL PRIMARY KEY,
  workout_id INT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id INT NOT NULL REFERENCES exercises(id),
  notes TEXT,
  visibility TEXT NOT NULL DEFAULT 'public'
);
CREATE TABLE IF NOT EXISTS workout_sets (
  id SERIAL PRIMARY KEY,
  workout_exercise_id INT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  set_number INT NOT NULL,
  weight DOUBLE PRECISION NOT NULL,
  reps INT NOT NULL
);
CREATE TABLE IF NOT EXISTS follows (
  follower_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (follower_id, followee_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  sender_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_workout_exercises_workout ON workout_exercises (workout_id);
CREATE INDEX IF NOT EXISTS idx_workout_sets_we ON workout_sets (workout_exercise_id);
CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages (sender_id, recipient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages (recipient_id, sender_id, created_at);

-- Google sign-in. Written as upgrades so a database created before this feature picks them up too.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_key ON users (google_sub);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_confirmed_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_visibility JSONB NOT NULL DEFAULT '{"avatar":"public","bioTag":"public","sport":"public","weight":"public","height":"public","joinDate":"public","prs":"public"}'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS age TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS age_visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE workout_exercises ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public';

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_user ON email_verification_tokens (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS auth_request_events (
  id SERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  ip_addr TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_request_events_lookup ON auth_request_events (event_type, ip_addr, created_at DESC);

CREATE TABLE IF NOT EXISTS avatar_change_events (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_avatar_change_events_user ON avatar_change_events (user_id, created_at DESC);
`;

const EXERCISES = [
  { name: 'Bench Press', exercise_class: 'WeightLifting', muscle_group: 'chest' },
  { name: 'Squat', exercise_class: 'WeightLifting', muscle_group: 'legs' },
  { name: 'Deadlift', exercise_class: 'WeightLifting', muscle_group: 'back' },
  { name: 'Overhead Press', exercise_class: 'WeightLifting', muscle_group: 'shoulders' },
  { name: 'Barbell Row', exercise_class: 'WeightLifting', muscle_group: 'back' },
];

async function initOnce() {
  await pool.query(SCHEMA);
  for (const exercise of EXERCISES) {
    await pool.query(
      'INSERT INTO exercises (name, exercise_class, muscle_group) VALUES ($1, $2, $3) ON CONFLICT (name) DO UPDATE SET exercise_class = EXCLUDED.exercise_class, muscle_group = EXCLUDED.muscle_group',
      [exercise.name, exercise.exercise_class, exercise.muscle_group],
    );
  }
  if (process.env.SEED_DEMO === 'true') await seedDemoData();
}

// The database container may still be starting when the API boots, so retry.
async function init(attempts = 20, delayMs = 1500) {
  for (let i = 1; ; i++) {
    try {
      return await initOnce();
    } catch (err) {
      if (i >= attempts) throw err;
      console.log(`Database not ready (${err.code || err.message}), retrying ${i}/${attempts}`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

module.exports = { init, EXERCISES };
