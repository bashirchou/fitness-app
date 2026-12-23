import { Api, Conversation, LOG_PAGE_SIZE, LogEntry, Paged, Profile, Session, UserSummary } from './types';

// Mock implementation of Api: sample data kept in memory, no network, never touches the database.
// Writes (logs, follows, messages) live only for the lifetime of the app session.

const ME = '1';
const FEED_PAGE_SIZE = 10;

const MOCK_SPORTS = ['Weightlifting', 'Powerlifting', 'Bodybuilding', 'CrossFit', 'Running', 'Cycling', 'Swimming', 'Yoga', 'Other'];

// Editable while the app runs (a changed username, sport, about text or photo), lost on reload.
const USERS = [
  { id: '1', username: 'Labib', joinDateIso: '1998-11-11' },
  { id: '2', username: 'Jake', joinDateIso: '2024-03-01' },
  { id: '3', username: 'Maria', joinDateIso: '2024-03-01' },
  { id: '4', username: 'Sam', joinDateIso: '2024-03-01' },
  { id: '5', username: 'Dre', joinDateIso: '2024-03-01' },
  { id: '6', username: 'Chloe', joinDateIso: '2024-03-01' },
].map((u) => ({ ...u, sport: 'Weightlifting', bioTag: 'Tracking workouts', avatarUri: null as string | null }));

const nov = (day: number) => `2026-11-${String(day).padStart(2, '0')}`;

const LIFTS: [string, number, number][] = [
  ['Bench Press', 315, 10],
  ['Squat', 405, 10],
  ['Deadlift', 495, 15],
];
const LABIB_DAYS = [3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 25, 27, 29];

// userId, exercise, day, weight, reps
const OTHER_LOGS: [string, string, number, number, number][] = [
  ['2', 'Bench Press', 29, 315, 2],
  ['2', 'Squat', 26, 365, 3],
  ['3', 'Squat', 28, 225, 5],
  ['3', 'Deadlift', 23, 275, 3],
  ['4', 'Deadlift', 27, 405, 1],
  ['4', 'Bench Press', 20, 225, 5],
  ['5', 'Squat', 26, 315, 3],
  ['6', 'Bench Press', 25, 135, 8],
];

// from, to, body, minutes ago, read
const MESSAGES: [string, string, string, number, boolean][] = [
  ['2', ME, 'bro what did you hit on bench', 600, true],
  [ME, '2', '275 for 3 today', 590, true],
  ['2', ME, 'clean. i got 315 x 2', 580, true],
  ['2', ME, 'send the log', 3, false],
  ['2', ME, 'just posted it', 2, false],
  ['3', ME, 'pr day tomorrow?', 60, false],
  ['4', ME, 'nice squat', 3000, true],
  [ME, '5', 'what program are you on', 4300, true],
  ['6', ME, 'see you at the gym', 14000, true],
];

type Msg = { id: string; from: string; to: string; body: string; createdAtIso: string; read: boolean };

const paged = <T,>(all: T[], page: number, size: number): Paged<T> => ({
  items: all.slice((page - 1) * size, page * size),
  page,
  pageCount: Math.max(1, Math.ceil(all.length / size)),
});

const newest = (a: LogEntry, b: LogEntry) => b.dateIso.localeCompare(a.dateIso) || Number(b.id) - Number(a.id);

export function createMockApi(): Api {
  let nextId = 1000;
  const nameOf = (id: string) => USERS.find((u) => u.id === id)?.username ?? 'Unknown';
  const resolve = (userId?: string) => (!userId || userId === 'me' ? ME : userId);
  const clone = (l: LogEntry): LogEntry => ({ ...l, sets: l.sets.map((s) => ({ ...s })) });

  const makeLog = (userId: string, exercise: string, date: string, sets: { weight: number; reps: number }[], notes: string | null = null): LogEntry => ({
    id: String(nextId++),
    userId,
    username: nameOf(userId),
    dateIso: date,
    exerciseName: exercise,
    notes,
    sets: sets.map((s, i) => ({ setNumber: i + 1, weight: s.weight, reps: s.reps })),
  });

  const logs: LogEntry[] = [];
  const totals = [0, 1, 2].map((l) => LABIB_DAYS.filter((_, i) => i % 3 === l).length);
  const seen = [0, 0, 0];
  LABIB_DAYS.forEach((day, i) => {
    const lift = i % 3;
    const [exercise, pr, step] = LIFTS[lift];
    const weight = pr - step * (totals[lift] - 1 - seen[lift]++);
    logs.push(makeLog(ME, exercise, nov(day), [{ weight, reps: 3 }, { weight, reps: 3 }, { weight: weight - 10, reps: 5 }]));
  });
  for (const [userId, exercise, day, weight, reps] of OTHER_LOGS) logs.push(makeLog(userId, exercise, nov(day), [{ weight, reps }]));

  const following = new Set<string>(['2']);
  const now = Date.now();
  const messages: Msg[] = MESSAGES.map(([from, to, body, minutesAgo, read]) => ({
    id: String(nextId++),
    from,
    to,
    body,
    createdAtIso: new Date(now - minutesAgo * 60000).toISOString(),
    read,
  }));

  const session = (email: string): Session => ({ token: 'mock-token', user: { id: ME, email: email || 'labib@example.com', username: 'Labib' } });

  const summary = (id: string): UserSummary => {
    const user = USERS.find((u) => u.id === id);
    return { userId: id, username: nameOf(id), avatarUri: user?.avatarUri ?? null, sport: user?.sport ?? 'Weightlifting' };
  };

  const api: Api = {
    health: async () => true,
    login: async (email) => session(email),
    signup: async () => ({ ok: true, message: 'Account created. Please confirm your email before logging in.' }),
    forgotPassword: async () => ({ ok: true, message: 'If an account exists for this email, we sent reset instructions.' }),
    resendConfirmation: async () => ({ ok: true, message: 'If this account is pending verification, we sent a confirmation email.' }),
    resetPassword: async () => ({ ok: true }),
    confirmEmail: async () => ({ ok: true }),
    googleLogin: async () => session(''),
    getExercises: async () => [
      { name: 'Bench Press', exercise_class: 'WeightLifting' },
      { name: 'Squat', exercise_class: 'WeightLifting' },
      { name: 'Deadlift', exercise_class: 'WeightLifting' },
      { name: 'Overhead Press', exercise_class: 'WeightLifting' },
      { name: 'Barbell Row', exercise_class: 'WeightLifting' },
    ],

    getLogDates: async ({ userId, exercise, page }) => {
      const uid = resolve(userId);
      const dates = Array.from(
        new Set(logs.filter((l) => l.userId === uid && (!exercise || l.exerciseName.toLowerCase() === exercise.toLowerCase())).map((l) => l.dateIso)),
      )
        .sort()
        .reverse();
      return paged(dates, page, LOG_PAGE_SIZE);
    },

    getLogs: async ({ userId, exercise, date, from, to }) =>
      logs
        .filter(
          (l) =>
            l.userId === resolve(userId) &&
            (!exercise || l.exerciseName.toLowerCase() === exercise.toLowerCase()) &&
            (!date || l.dateIso === date) &&
            (!from || l.dateIso >= from) &&
            (!to || l.dateIso <= to),
        )
        .sort(newest)
        .map(clone),

    saveLog: async (input, id) => {
      if (input.sets.length === 0) throw new Error('between 1 and 50 sets required');
      if (id) {
        const existing = logs.find((l) => l.id === id && l.userId === ME);
        if (!existing) throw new Error('log not found');
        const updated = makeLog(ME, input.exercise, input.date, input.sets, input.notes ?? null);
        Object.assign(existing, { ...updated, id });
        return clone(existing);
      }
      const created = makeLog(ME, input.exercise, input.date, input.sets, input.notes ?? null);
      logs.push(created);
      return clone(created);
    },

    deleteLog: async (id) => {
      const i = logs.findIndex((l) => l.id === id && l.userId === ME);
      if (i >= 0) logs.splice(i, 1);
    },

    deleteLogsByDate: async (date) => {
      for (let i = logs.length - 1; i >= 0; i--) {
        if (logs[i].userId === ME && logs[i].dateIso === date) logs.splice(i, 1);
      }
    },

    getFeed: async (page) => {
      const items = logs.filter((l) => l.userId !== ME && following.has(l.userId)).sort(newest).map(clone);
      return paged(items, page, FEED_PAGE_SIZE);
    },

    searchUsers: async (q) =>
      USERS.filter((u) => u.id !== ME && u.username.toLowerCase().includes(q.trim().toLowerCase())).map((u) => summary(u.id)),

    getProfile: async (userId) => {
      const id = resolve(userId);
      const user = USERS.find((u) => u.id === id);
      if (!user) throw new Error('user not found');
      const best = (exercise: string) =>
        logs.filter((l) => l.userId === id && l.exerciseName === exercise).reduce((max, l) => Math.max(max, ...l.sets.map((s) => s.weight)), 0);
      const profile: Profile = {
        ...summary(id),
        bioTag: user.bioTag,
        joinDateIso: user.joinDateIso,
        prs: { bench: best('Bench Press'), squat: best('Squat'), deadlift: best('Deadlift') },
        followersCount: id === ME ? 0 : 3 + (following.has(id) ? 1 : 0),
        followingCount: id === ME ? following.size : 2,
        isFollowing: following.has(id),
        isMe: id === ME,
      };
      return profile;
    },

    getSports: async () => [...MOCK_SPORTS],

    // Same rules as the backend, so the screens behave the same in both modes.
    updateProfile: async (patch) => {
      const me = USERS.find((u) => u.id === ME);
      if (!me) throw new Error('user not found');
      if (patch.username !== undefined) {
        if (!/^[A-Za-z0-9_]{2,24}$/.test(patch.username)) throw new Error('username must be 2-24 letters, numbers or underscores');
        if (USERS.some((u) => u.id !== ME && u.username === patch.username)) throw new Error('username already taken');
      }
      if (patch.sport !== undefined && !MOCK_SPORTS.includes(patch.sport)) throw new Error('unknown sport');
      const about = patch.bioTag === undefined ? undefined : patch.bioTag.trim();
      if (about !== undefined && (!about || about.length > 60)) throw new Error('about must be 1-60 characters');
      if (patch.username === undefined && patch.sport === undefined && about === undefined) throw new Error('nothing to update');

      if (patch.username !== undefined) {
        me.username = patch.username;
        logs.filter((l) => l.userId === ME).forEach((l) => (l.username = me.username));
      }
      if (patch.sport !== undefined) me.sport = patch.sport;
      if (about !== undefined) me.bioTag = about;
      return api.getProfile();
    },

    // No upload in mock mode: the chosen picture is just remembered for this session.
    setAvatar: async (uri) => {
      const me = USERS.find((u) => u.id === ME);
      if (me) me.avatarUri = uri;
      return api.getProfile();
    },

    removeAvatar: async () => {
      const me = USERS.find((u) => u.id === ME);
      if (me) me.avatarUri = null;
      return api.getProfile();
    },

    toggleFollow: async (userId) => {
      if (following.delete(userId)) return { isFollowing: false };
      following.add(userId);
      return { isFollowing: true };
    },

    getConversations: async () => {
      const byUser = new Map<string, Msg[]>();
      for (const m of messages) {
        const other = m.from === ME ? m.to : m.from;
        byUser.set(other, [...(byUser.get(other) ?? []), m]);
      }
      const result: Conversation[] = [];
      byUser.forEach((list, other) => {
        const last = [...list].sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso)).pop() as Msg;
        result.push({
          userId: other,
          username: nameOf(other),
          avatarUri: summary(other).avatarUri,
          lastMessage: last.body,
          lastAtIso: last.createdAtIso,
          unread: list.filter((m) => m.to === ME && !m.read).length,
        });
      });
      return result.sort((a, b) => b.lastAtIso.localeCompare(a.lastAtIso));
    },

    getMessages: async (userId) => {
      messages.filter((m) => m.from === userId && m.to === ME).forEach((m) => (m.read = true));
      return messages
        .filter((m) => (m.from === ME && m.to === userId) || (m.from === userId && m.to === ME))
        .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso))
        .map((m) => ({ id: m.id, fromMe: m.from === ME, body: m.body, createdAtIso: m.createdAtIso }));
    },

    sendMessage: async (userId, body) => {
      const m: Msg = { id: String(nextId++), from: ME, to: userId, body, createdAtIso: new Date().toISOString(), read: true };
      messages.push(m);
      return { id: m.id, fromMe: true, body: m.body, createdAtIso: m.createdAtIso };
    },
  };
  return api;
}
