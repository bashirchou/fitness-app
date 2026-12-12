const { pool } = require('./db');
const { hashPassword } = require('./auth');
const { saveLog, withTransaction } = require('./logs-service');

// Demo data for local development only (SEED_DEMO=true). All demo users share this password.
const DEMO_PASSWORD = 'password123';

const LIFTS = [
  ['Bench Press', 315, 10],
  ['Squat', 405, 10],
  ['Deadlift', 495, 15],
];
const LABIB_DAYS = [3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 25, 27, 29];

const pad = (n) => String(n).padStart(2, '0');
const nov = (day) => `2026-11-${pad(day)}`;

function labibLogs() {
  const plan = LABIB_DAYS.map((day, i) => ({ day, lift: i % 3 }));
  const totals = [0, 1, 2].map((l) => plan.filter((p) => p.lift === l).length);
  const seen = [0, 0, 0];
  return plan.map(({ day, lift }) => {
    const [exercise, pr, step] = LIFTS[lift];
    const weight = pr - step * (totals[lift] - 1 - seen[lift]++);
    return {
      exercise,
      date: nov(day),
      notes: null,
      sets: [
        { weight, reps: 3 },
        { weight, reps: 3 },
        { weight: weight - 10, reps: 5 },
      ],
    };
  });
}

const OTHERS = [
  { username: 'Jake', logs: [['Bench Press', 29, 315, 2], ['Squat', 26, 365, 3]] },
  { username: 'Maria', logs: [['Squat', 28, 225, 5], ['Deadlift', 23, 275, 3]] },
  { username: 'Sam', logs: [['Deadlift', 27, 405, 1], ['Bench Press', 20, 225, 5]] },
  { username: 'Dre', logs: [['Squat', 26, 315, 3]] },
  { username: 'Chloe', logs: [['Bench Press', 25, 135, 8]] },
];

// [from, to, body, minutes ago, read]
const CONVERSATIONS = {
  Jake: [
    ['Jake', 'Labib', 'bro what did you hit on bench', 600, true],
    ['Labib', 'Jake', '275 for 3 today', 590, true],
    ['Jake', 'Labib', 'clean. i got 315 x 2', 580, true],
    ['Jake', 'Labib', 'send the log', 3, false],
    ['Jake', 'Labib', 'just posted it', 2, false],
  ],
  Maria: [['Maria', 'Labib', 'pr day tomorrow?', 60, false]],
  Sam: [['Sam', 'Labib', 'nice squat', 3000, true]],
  Dre: [['Labib', 'Dre', 'what program are you on', 4300, true]],
  Chloe: [['Chloe', 'Labib', 'see you at the gym', 14000, true]],
};

async function seedDemoData() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');

  if (rows[0].n === 0) {
    const hash = await hashPassword(DEMO_PASSWORD);
    const ids = {};
    const users = [{ username: 'Labib', joined: '1998-11-11' }, ...OTHERS.map((o) => ({ username: o.username, joined: '2024-03-01' }))];
    for (const u of users) {
      const r = await pool.query(
        'INSERT INTO users (email, username, password_hash, created_at) VALUES ($1, $2, $3, $4) RETURNING id',
        [`${u.username.toLowerCase()}@example.com`, u.username, hash, u.joined],
      );
      ids[u.username] = r.rows[0].id;
    }

    await withTransaction(async (client) => {
      for (const log of labibLogs()) await saveLog(client, ids.Labib, log);
      for (const o of OTHERS) {
        for (const [exercise, day, weight, reps] of o.logs) {
          await saveLog(client, ids[o.username], { exercise, date: nov(day), notes: null, sets: [{ weight, reps }] });
        }
      }
    });

    await pool.query('INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2)', [ids.Labib, ids.Jake]);
    for (const list of Object.values(CONVERSATIONS)) {
      for (const [from, to, body, minutesAgo, read] of list) {
        await pool.query(
          `INSERT INTO messages (sender_id, recipient_id, body, created_at, read_at)
           VALUES ($1, $2, $3, now() - make_interval(mins => $4), CASE WHEN $5 THEN now() ELSE NULL END)`,
          [ids[from], ids[to], body, minutesAgo, read],
        );
      }
    }
    console.log(`Seeded demo data. Log in as labib@example.com / ${DEMO_PASSWORD}`);
  }

  await pool.query(
    "UPDATE users SET email_confirmed_at = now() WHERE email_confirmed_at IS NULL AND email LIKE '%@example.com'",
  );
}

module.exports = { seedDemoData };
