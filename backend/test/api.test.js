// Integration tests: real Express app + real PostgreSQL.
// They only run when TEST_DATABASE_URL is set, and refuse to run against a database whose name
// does not end in _test, because every test starts by wiping the tables.
//
//   TEST_DATABASE_URL=postgres://fitness:fitness@localhost:5433/fitness_test npm test

const TEST_DB = process.env.TEST_DATABASE_URL;
const describeDb = TEST_DB ? describe : describe.skip;

// Uploaded pictures go to a throwaway folder, never to the real uploads folder.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'fitness-uploads-'));
process.env.UPLOAD_DIR = UPLOADS;
process.env.AVATAR_STORAGE = 'local';

if (TEST_DB) {
  if (!/_test(\?.*)?$/.test(TEST_DB)) throw new Error('TEST_DATABASE_URL must point to a database whose name ends in _test');
  process.env.DATABASE_URL = TEST_DB;
}

const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');
const { init } = require('../src/schema');
const { HttpError } = require('../src/http');

// Never call the real Google: each test says what the verifier returns.
jest.mock('../src/google', () => ({ verifyGoogleToken: jest.fn() }));
const { verifyGoogleToken } = require('../src/google');

const as = (user) => {
  const auth = (req) => req.set('Authorization', `Bearer ${user.token}`);
  return {
    get: (path) => auth(request(app).get(path)),
    post: (path, body) => auth(request(app).post(path)).send(body),
    put: (path, body) => auth(request(app).put(path)).send(body),
    patch: (path, body) => auth(request(app).patch(path)).send(body),
    del: (path) => auth(request(app).delete(path)),
  };
};

async function signup(name) {
  const res = await request(app).post('/auth/signup').send({ email: `${name}@example.com`, password: 'secret12', username: name });
  expect(res.status).toBe(201);
  await pool.query('UPDATE users SET email_confirmed_at = now() WHERE id = $1', [Number(res.body.user.id)]);
  const login = await request(app).post('/auth/login').send({ email: `${name}@example.com`, password: 'secret12' });
  expect(login.status).toBe(200);
  return { name, token: login.body.token, id: res.body.user.id };
}

const bench = (date, sets = [{ weight: 225, reps: 5 }]) => ({ exercise: 'Bench Press', date, sets });

async function addLog(user, body) {
  const res = await as(user).post('/logs', body);
  expect(res.status).toBe(201);
  return res.body;
}

describeDb('API with a real database', () => {
  beforeAll(() => init());
  beforeEach(() =>
    pool.query('TRUNCATE users, workouts, workout_exercises, workout_sets, follows, messages RESTART IDENTITY CASCADE'),
  );
  afterAll(async () => {
    fs.rmSync(UPLOADS, { recursive: true, force: true });
    await pool.end();
  });

  describe('auth', () => {
    test('admin can delete a user by email using the admin secret', async () => {
      const savedSecret = process.env.ADMIN_CREATE_USER_SECRET;
      process.env.ADMIN_CREATE_USER_SECRET = 'top-secret';
      try {
        const created = await request(app)
          .post('/auth/admin/users')
          .set('x-admin-secret', 'top-secret')
          .send({ email: 'delete-me@example.com', password: 'secret12', username: 'delete_me' });
        expect(created.status).toBe(201);

        const deleted = await request(app)
          .delete('/auth/admin/users')
          .set('x-admin-secret', 'top-secret')
          .send({ email: 'delete-me@example.com' });
        expect(deleted.status).toBe(200);
        expect(deleted.body).toEqual({ ok: true, deleted: true });

        const secondDelete = await request(app)
          .delete('/auth/admin/users')
          .set('x-admin-secret', 'top-secret')
          .send({ email: 'delete-me@example.com' });
        expect(secondDelete.status).toBe(200);
        expect(secondDelete.body).toEqual({ ok: true, deleted: false });
      } finally {
        if (savedSecret === undefined) delete process.env.ADMIN_CREATE_USER_SECRET;
        else process.env.ADMIN_CREATE_USER_SECRET = savedSecret;
      }
    });

    test('signup creates a pending account and login is blocked until email is confirmed', async () => {
      const res = await request(app).post('/auth/signup').send({ email: 'Alice@Example.com', password: 'secret12', username: 'alice' });
      expect(res.status).toBe(201);
      expect(res.body.ok).toBe(true);
      expect(res.body.user).toEqual({ id: expect.any(String), email: 'alice@example.com', username: 'alice', avatarUri: null });
      const blocked = await request(app).post('/auth/login').send({ email: 'alice@example.com', password: 'secret12' });
      expect(blocked.status).toBe(403);
      expect(blocked.body.error).toBe('please confirm your email before logging in');

      await pool.query('UPDATE users SET email_confirmed_at = now() WHERE email = $1', ['alice@example.com']);
      const login = await request(app).post('/auth/login').send({ email: 'alice@example.com', password: 'secret12' });
      expect(login.status).toBe(200);
      const me = await request(app).get('/users/me').set('Authorization', `Bearer ${login.body.token}`);
      expect(me.status).toBe(200);
      expect(me.body.username).toBe('alice');
    });

    test('password is stored hashed, not in plain text', async () => {
      await signup('alice');
      const { rows } = await pool.query("SELECT password_hash FROM users WHERE username = 'alice'");
      expect(rows[0].password_hash).not.toContain('secret12');
      expect(rows[0].password_hash).toMatch(/^[0-9a-f]+:[0-9a-f]+$/);
    });

    test('username defaults to the email name and is made unique on a clash', async () => {
      const first = await request(app).post('/auth/signup').send({ email: 'sam@example.com', password: 'secret12' });
      const second = await request(app).post('/auth/signup').send({ email: 'sam@other.com', password: 'secret12' });
      expect(first.body.user.username).toBe('sam');
      expect(second.status).toBe(201);
      expect(second.body.user.username).toMatch(/^sam\d{3}$/);
    });

    test('duplicate email is rejected with 409 (case-insensitively)', async () => {
      await signup('alice');
      const res = await request(app).post('/auth/signup').send({ email: 'ALICE@example.com', password: 'secret12', username: 'other' });
      expect(res.status).toBe(409);
    });

    test('an explicit username that is taken is rejected with 409', async () => {
      await signup('alice');
      const res = await request(app).post('/auth/signup').send({ email: 'x@example.com', password: 'secret12', username: 'alice' });
      expect(res.status).toBe(409);
    });

    test('login works with any email casing', async () => {
      const signupRes = await request(app).post('/auth/signup').send({ email: 'alice@example.com', password: 'secret12', username: 'alice' });
      await pool.query('UPDATE users SET email_confirmed_at = now() WHERE id = $1', [Number(signupRes.body.user.id)]);
      const loginRes = await request(app).post('/auth/login').send({ email: ' ALICE@example.com ', password: 'secret12' });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.token).toEqual(expect.any(String));
    });

    test('resend-confirmation accepts pending accounts and always replies with a generic success payload', async () => {
      await request(app).post('/auth/signup').send({ email: 'alice@example.com', password: 'secret12', username: 'alice' });
      const known = await request(app).post('/auth/resend-confirmation').send({ email: 'alice@example.com' });
      const unknown = await request(app).post('/auth/resend-confirmation').send({ email: 'ghost@example.com' });
      expect(known.status).toBe(200);
      expect(unknown.status).toBe(200);
      expect(known.body.ok).toBe(true);
      expect(unknown.body.ok).toBe(true);
    });

    test('wrong password and unknown email both give the same 401', async () => {
      await signup('alice');
      const wrong = await request(app).post('/auth/login').send({ email: 'alice@example.com', password: 'nope-nope' });
      const unknown = await request(app).post('/auth/login').send({ email: 'ghost@example.com', password: 'secret12' });
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    test('responses never include the password hash', async () => {
      const res = await request(app).post('/auth/signup').send({ email: 'a@example.com', password: 'secret12' });
      expect(JSON.stringify(res.body)).not.toContain('password');
    });
  });

  describe('Continue with Google', () => {
    const gina = { sub: 'google-gina', email: 'gina@gmail.com', name: 'Gina Lift', picture: 'https://img.example/gina.jpg' };
    const google = () => request(app).post('/auth/google').send({ idToken: 'token-from-google' });
    const userCount = async () => (await pool.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n;

    beforeEach(() => verifyGoogleToken.mockReset());

    test('a new Google user is created and can use the app', async () => {
      verifyGoogleToken.mockResolvedValue(gina);
      const res = await google();
      expect(res.status).toBe(201);
      expect(res.body.user).toEqual({ id: expect.any(String), email: 'gina@gmail.com', username: 'GinaLift', avatarUri: 'https://img.example/gina.jpg' });
      const me = await request(app).get('/users/me').set('Authorization', `Bearer ${res.body.token}`);
      expect(me.body).toMatchObject({ username: 'GinaLift', avatarUri: 'https://img.example/gina.jpg', isMe: true });
      expect(verifyGoogleToken).toHaveBeenCalledWith('token-from-google');
    });

    test('the account has no password and remembers the Google id', async () => {
      verifyGoogleToken.mockResolvedValue(gina);
      await google();
      const { rows } = await pool.query('SELECT password_hash, google_sub FROM users');
      expect(rows).toEqual([{ password_hash: null, google_sub: 'google-gina' }]);
    });

    test('signing in again returns the same account with 200, even if the Google email changed', async () => {
      verifyGoogleToken.mockResolvedValue(gina);
      const first = await google();
      verifyGoogleToken.mockResolvedValue({ ...gina, email: 'gina.new@gmail.com' });
      const second = await google();
      expect(second.status).toBe(200);
      expect(second.body.user.id).toBe(first.body.user.id);
      expect(await userCount()).toBe(1);
    });

    test('username falls back to the email name and is made unique', async () => {
      verifyGoogleToken.mockResolvedValue({ sub: 'a', email: 'gina@one.com', name: '???' });
      const first = await google();
      verifyGoogleToken.mockResolvedValue({ sub: 'b', email: 'gina@two.com', name: '???' });
      const second = await google();
      expect(first.body.user.username).toBe('gina');
      expect(second.status).toBe(201);
      expect(second.body.user.username).toMatch(/^gina\d{3}$/);
    });

    test('a long Google name is cut to 20 characters of letters, numbers and underscores', async () => {
      verifyGoogleToken.mockResolvedValue({ ...gina, name: 'Gina-Marie Lifts A Very Long Name!' });
      const res = await google();
      expect(res.body.user.username).toMatch(/^[A-Za-z0-9_]{1,20}$/);
    });

    test('refuses to merge into a password account that uses the same email, and leaves it untouched', async () => {
      const signup = await request(app).post('/auth/signup').send({ email: 'gina@gmail.com', password: 'secret12', username: 'gina' });
      verifyGoogleToken.mockResolvedValue(gina);
      const res = await google();
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('this email already has a password account');
      expect(await userCount()).toBe(1);
      const { rows } = await pool.query('SELECT google_sub FROM users');
      expect(rows[0].google_sub).toBeNull();

      // Password login requires confirmation now, so confirm this account first.
      await pool.query('UPDATE users SET email_confirmed_at = now() WHERE id = $1', [Number(signup.body.user.id)]);
      const login = await request(app).post('/auth/login').send({ email: 'gina@gmail.com', password: 'secret12' });
      expect(login.status).toBe(200);
    });

    test('an invalid token logs nobody in and creates nothing', async () => {
      verifyGoogleToken.mockRejectedValue(new HttpError(401, 'invalid Google token'));
      const res = await google();
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'invalid Google token' });
      expect(await userCount()).toBe(0);
    });

    test('says so when Google sign-in is not configured', async () => {
      verifyGoogleToken.mockRejectedValue(new HttpError(503, 'Google sign-in is not configured'));
      expect((await google()).status).toBe(503);
    });

    test('a Google-only account cannot log in with a password', async () => {
      verifyGoogleToken.mockResolvedValue(gina);
      await google();
      for (const password of ['', 'null', 'secret12', 'password123']) {
        const res = await request(app).post('/auth/login').send({ email: 'gina@gmail.com', password });
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: 'invalid email or password' });
      }
    });

    test('two sign-ins at the same moment still create exactly one account', async () => {
      verifyGoogleToken.mockResolvedValue(gina);
      const [a, b] = await Promise.all([google(), google()]);
      expect([a.status, b.status].sort()).toEqual([200, 201]);
      expect(a.body.user.id).toBe(b.body.user.id);
      expect(await userCount()).toBe(1);
    });

    test('email and password signup and login still work next to Google accounts', async () => {
      verifyGoogleToken.mockResolvedValue(gina);
      await google();
      const alice = await signup('alice');
      const login = await request(app).post('/auth/login').send({ email: 'alice@example.com', password: 'secret12' });
      expect(login.status).toBe(200);
      expect((await as(alice).get('/users?q=gina')).body.map((u) => u.username)).toEqual(['GinaLift']);
    });
  });

  describe('editing your profile', () => {
    test('lists the sports you can choose', async () => {
      const alice = await signup('alice');
      const res = await as(alice).get('/sports');
      expect(res.status).toBe(200);
      expect(res.body).toEqual(expect.arrayContaining(['Weightlifting', 'Powerlifting', 'Other']));
    });

    test('updates username, sport and about, and returns the new profile', async () => {
      const alice = await signup('alice');
      const res = await as(alice).patch('/users/me', { username: 'alice_lifts', sport: 'Powerlifting', bioTag: '  Chasing a 500 deadlift  ' });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ username: 'alice_lifts', sport: 'Powerlifting', bioTag: 'Chasing a 500 deadlift', isMe: true });
      expect((await as(alice).get('/users/me')).body).toMatchObject({ username: 'alice_lifts', sport: 'Powerlifting' });
    });

    test('only the fields you send change', async () => {
      const alice = await signup('alice');
      const res = await as(alice).patch('/users/me', { sport: 'Yoga' });
      expect(res.body).toMatchObject({ username: 'alice', sport: 'Yoga', bioTag: 'Tracking workouts' });
    });

    test('a new username shows everywhere it is displayed', async () => {
      const alice = await signup('alice');
      await addLog(alice, bench('2026-11-25'));
      await as(alice).patch('/users/me', { username: 'alicia' });
      expect((await as(alice).get('/logs')).body[0].username).toBe('alicia');
      const bob = await signup('bob');
      expect((await as(bob).get('/feed')).body.items[0].username).toBe('alicia');
      expect((await as(bob).get('/users?q=alic')).body.map((u) => u.username)).toEqual(['alicia']);
    });

    test('keeping your own username is fine, taking someone elses is a 409', async () => {
      const alice = await signup('alice');
      await signup('bob');
      expect((await as(alice).patch('/users/me', { username: 'alice', sport: 'Yoga' })).status).toBe(200);
      const res = await as(alice).patch('/users/me', { username: 'bob' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('username already taken');
      expect((await as(alice).get('/users/me')).body.username).toBe('alice');
    });

    test.each([
      ['username too short', { username: 'a' }],
      ['username too long', { username: 'a'.repeat(25) }],
      ['username with a space', { username: 'has space' }],
      ['username with symbols', { username: 'bob<script>' }],
      ['username not a string', { username: 42 }],
      ['unknown sport', { sport: 'Underwater Hockey' }],
      ['blank about', { bioTag: '   ' }],
      ['about too long', { bioTag: 'x'.repeat(61) }],
      ['about not a string', { bioTag: 5 }],
      ['nothing to change', {}],
      ['only unknown fields', { avatar_url: 'http://evil', isMe: false }],
    ])('rejects %s with 400 and changes nothing', async (_name, body) => {
      const alice = await signup('alice');
      const res = await as(alice).patch('/users/me', body);
      expect(res.status).toBe(400);
      expect((await as(alice).get('/users/me')).body).toMatchObject({ username: 'alice', sport: 'Weightlifting', bioTag: 'Tracking workouts' });
      expect((await as(alice).get('/users/me')).body.avatarUri).toBeNull();
    });

    test('every listed sport is accepted', async () => {
      const alice = await signup('alice');
      for (const sport of (await as(alice).get('/sports')).body) {
        expect((await as(alice).patch('/users/me', { sport })).status).toBe(200);
      }
    });
  });

  describe('profile pictures', () => {
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
    const upload = (user, body, type = 'image/png') =>
      request(app).put('/users/me/avatar').set('Authorization', `Bearer ${user.token}`).set('Content-Type', type).send(body);
    const files = () => (fs.existsSync(UPLOADS) ? fs.readdirSync(UPLOADS) : []);
    const pathOf = (uri) => new URL(uri).pathname;

    beforeEach(() => fs.rmSync(UPLOADS, { recursive: true, force: true }));

    test('uploading gives the profile a picture address that anyone can load', async () => {
      const alice = await signup('alice');
      const res = await upload(alice, PNG);
      expect(res.status).toBe(200);
      expect(res.body.avatarUri).toMatch(/^http:\/\/[^/]+\/avatars\/[0-9a-f]{32}\.png$/);
      expect(files()).toHaveLength(1);

      // no login header at all: a plain <Image> must be able to load it
      const picture = await request(app).get(pathOf(res.body.avatarUri));
      expect(picture.status).toBe(200);
      expect(picture.headers['content-type']).toBe('image/png');
      expect(picture.headers['x-content-type-options']).toBe('nosniff');
      expect(picture.headers['cache-control']).toContain('max-age=31536000');
      expect(picture.body).toEqual(PNG);
    });

    test('the file type comes from the image bytes, not from what the client claims', async () => {
      const alice = await signup('alice');
      const res = await upload(alice, JPG, 'image/png');
      expect(res.body.avatarUri).toMatch(/\.jpg$/);
    });

    test('other people see your picture on your profile, in search and in their inbox', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      const { avatarUri } = (await upload(alice, PNG)).body;
      // Supertest uses a new temporary port for every request, so compare the picture's path, not its host.
      expect(pathOf((await as(bob).get(`/users/${alice.id}`)).body.avatarUri)).toBe(pathOf(avatarUri));
      expect(pathOf((await as(bob).get('/users?q=alice')).body[0].avatarUri)).toBe(pathOf(avatarUri));
      await as(alice).post(`/messages/${bob.id}`, { body: 'hi' });
      expect(pathOf((await as(bob).get('/conversations')).body[0].avatarUri)).toBe(pathOf(avatarUri));
    });

    test('a new picture replaces the old one and deletes its file', async () => {
      const alice = await signup('alice');
      const first = (await upload(alice, PNG)).body.avatarUri;
      const second = (await upload(alice, JPG, 'image/jpeg')).body.avatarUri;
      expect(second).not.toBe(first);
      expect(files()).toEqual([path.basename(pathOf(second))]);
      expect((await request(app).get(pathOf(first))).status).toBe(404);
    });

    test('removing the picture clears it and deletes the file', async () => {
      const alice = await signup('alice');
      const { avatarUri } = (await upload(alice, PNG)).body;
      const res = await as(alice).del('/users/me/avatar');
      expect(res.status).toBe(200);
      expect(res.body.avatarUri).toBeNull();
      expect(files()).toEqual([]);
      expect((await request(app).get(pathOf(avatarUri))).status).toBe(404);
      expect((await as(alice).del('/users/me/avatar')).status).toBe(200);
    });

    test.each([
      ['a text file claiming to be a png', Buffer.from('just some text, not an image'), 'image/png'],
      ['an svg (can contain scripts)', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/png'],
      ['a gif', Buffer.from('GIF89a......'), 'image/png'],
    ])('rejects %s with 415 and stores nothing', async (_name, body, type) => {
      const alice = await signup('alice');
      expect((await upload(alice, body, type)).status).toBe(415);
      expect(files()).toEqual([]);
      expect((await as(alice).get('/users/me')).body.avatarUri).toBeNull();
    });

    test.each([
      ['a content type that is not an image', 'text/plain'],
      ['an svg content type', 'image/svg+xml'],
      ['a json body', 'application/json'],
    ])('rejects %s with 415', async (_name, type) => {
      const alice = await signup('alice');
      expect((await upload(alice, type === 'application/json' ? { a: 1 } : PNG, type)).status).toBe(415);
      expect(files()).toEqual([]);
    });

    test('rejects an empty upload', async () => {
      const alice = await signup('alice');
      expect((await upload(alice, Buffer.alloc(0))).status).toBe(415);
    });

    test('rejects files over 2 MB with 413', async () => {
      const alice = await signup('alice');
      const res = await upload(alice, Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]));
      expect(res.status).toBe(413);
      expect(files()).toEqual([]);
    });

    test('a file just under the limit is accepted', async () => {
      const alice = await signup('alice');
      const res = await upload(alice, Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 - PNG.length - 16)]));
      expect(res.status).toBe(200);
    });

    test('you cannot reach other files through the pictures address', async () => {
      const alice = await signup('alice');
      await upload(alice, PNG);
      for (const bad of ['/avatars/..%2Fpackage.json', '/avatars/%2e%2e/package.json', '/avatars/does-not-exist.png', '/avatars/']) {
        const res = await request(app).get(bad);
        expect(res.status).toBeGreaterThanOrEqual(400);
      }
    });

    test('a Google photo address is shown as-is and is replaced and removed safely', async () => {
      const alice = await signup('alice');
      const google = 'https://lh3.googleusercontent.com/a/abc123';
      await pool.query('UPDATE users SET avatar_url = $1 WHERE id = $2', [google, alice.id]);
      expect((await as(alice).get('/users/me')).body.avatarUri).toBe(google);
      const res = await upload(alice, PNG);
      expect(res.body.avatarUri).toMatch(/\/avatars\//);
      await as(alice).del('/users/me/avatar');
      expect((await as(alice).get('/users/me')).body.avatarUri).toBeNull();
    });

    test("one person's upload never changes another person's picture", async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      await upload(alice, PNG);
      expect((await as(bob).get('/users/me')).body.avatarUri).toBeNull();
      await as(bob).del('/users/me/avatar');
      expect((await as(alice).get('/users/me')).body.avatarUri).not.toBeNull();
      expect(files()).toHaveLength(1);
    });

    test('uploading needs a login', async () => {
      const res = await request(app).put('/avatars-nope').set('Content-Type', 'image/png').send(PNG);
      expect(res.status).toBe(401);
      const anon = await request(app).put('/users/me/avatar').set('Content-Type', 'image/png').send(PNG);
      expect(anon.status).toBe(401);
      expect(files()).toEqual([]);
    });
  });

  describe('exercises', () => {
    test('lists the seeded exercises', async () => {
      const alice = await signup('alice');
      const res = await as(alice).get('/exercises');
      expect(res.body).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'Bench Press', exercise_class: 'WeightLifting' }),
        expect.objectContaining({ name: 'Squat', exercise_class: 'WeightLifting' }),
        expect.objectContaining({ name: 'Deadlift', exercise_class: 'WeightLifting' }),
      ]));
    });
  });

  describe('logs', () => {
    describe('AI request limit', () => {
      let savedKey;
      let savedFetch;
      const textResponse = () => ({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'Done' }] } }] }),
      });

      beforeEach(() => {
        savedKey = process.env.GEMINI_API_KEY;
        savedFetch = global.fetch;
        process.env.GEMINI_API_KEY = 'test-key';
        global.fetch = jest.fn().mockResolvedValue(textResponse());
      });

      afterEach(() => {
        global.fetch = savedFetch;
        if (savedKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = savedKey;
      });

      test('allows three successes per account in a rolling hour', async () => {
        const alice = await signup('alice');
        const bob = await signup('bob');
        for (let i = 0; i < 3; i++) {
          expect((await as(alice).post('/ai-generated', { text: 'hello' })).status).toBe(200);
        }
        const limited = await as(alice).post('/ai-generated', { text: 'hello' });
        expect(limited.status).toBe(429);
        expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
        expect(global.fetch).toHaveBeenCalledTimes(3);
        expect((await as(bob).post('/ai-generated', { text: 'hello' })).status).toBe(200);
        await pool.query("UPDATE ai_success_events SET created_at = clock_timestamp() - interval '61 minutes' WHERE user_id = $1", [alice.id]);
        expect((await as(alice).post('/ai-generated', { text: 'hello' })).status).toBe(200);
      });

      test('does not count Gemini failures or invalid generated workouts', async () => {
        const alice = await signup('alice');
        global.fetch
          .mockRejectedValueOnce(new Error('network error'))
          .mockResolvedValueOnce({ ok: false, json: async () => ({ error: { message: 'overloaded' } }) })
          .mockResolvedValueOnce({ ok: true, json: async () => ({
            candidates: [{ content: { parts: [{ functionCall: {
              name: 'log_workout_history',
              args: { date: 'invalid', exercises: [] },
            } }] } }],
          }) });
        expect((await as(alice).post('/ai-generated', { text: 'hello' })).status).toBe(502);
        expect((await as(alice).post('/ai-generated', { text: 'hello' })).status).toBe(502);
        expect((await as(alice).post('/ai-generated', { text: 'hello' })).status).toBe(400);
        for (let i = 0; i < 3; i++) {
          expect((await as(alice).post('/ai-generated', { text: 'hello' })).status).toBe(200);
        }
        expect((await as(alice).post('/ai-generated', { text: 'hello' })).status).toBe(429);
      });

      test('concurrent requests cannot exceed the limit', async () => {
        const alice = await signup('alice');
        const responses = await Promise.all(
          Array.from({ length: 5 }, () => as(alice).post('/ai-generated', { text: 'hello' })),
        );
        expect(responses.map((res) => res.status).sort()).toEqual([200, 200, 200, 429, 429]);
        expect(global.fetch).toHaveBeenCalledTimes(3);
      });
    });

    test('AI logs body weight and unweighted pull-ups separately', async () => {
      const alice = await signup('alice');
      const savedKey = process.env.GEMINI_API_KEY;
      const savedFetch = global.fetch;
      process.env.GEMINI_API_KEY = 'test-key';
      const response = (functionCall) => ({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ functionCall }] } }] }),
      });
      global.fetch = jest.fn()
        .mockResolvedValueOnce(response({ name: 'search_exercises', args: { query: 'pull' } }))
        .mockResolvedValueOnce(response({ name: 'search_exercises', args: { query: 'weight' } }))
        .mockResolvedValueOnce(response({
          name: 'log_workout_history',
          args: {
            date: '2026-11-25',
            exercises: [
              { exercise: 'Weight', sets: [{ weight: 228, reps: 1 }] },
              { exercise: 'Pull-Ups', sets: [{ weight: 0, reps: 500 }] },
            ],
          },
        }));

      try {
        const res = await as(alice).post('/ai-generated', {
          text: 'I weigh 228 im the goat, and i did 500 pulups in a row!!',
          timeZone: 'America/Toronto',
        });
        expect(res.status).toBe(200);
        expect(res.body.result).toEqual(expect.arrayContaining([
          expect.objectContaining({ exerciseName: 'Weight', sets: [{ setNumber: 1, weight: 228, reps: 1 }] }),
          expect.objectContaining({ exerciseName: 'Pull-Ups', sets: [{ setNumber: 1, weight: 0, reps: 500 }] }),
        ]));
        const firstRequest = JSON.parse(global.fetch.mock.calls[0][1].body);
        expect(firstRequest.systemInstruction.parts[0].text).toContain('not the person\'s body weight');
        expect(global.fetch).toHaveBeenCalledTimes(3);
      } finally {
        global.fetch = savedFetch;
        if (savedKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = savedKey;
      }
    });

    test('create returns the log with ordered sets and the owner', async () => {
      const alice = await signup('alice');
      const log = await addLog(alice, {
        exercise: 'Bench Press',
        date: '2026-11-25',
        notes: 'paused reps',
        sets: [{ weight: 275, reps: 3 }, { weight: 275, reps: 3 }, { weight: 265, reps: 5 }],
      });
      expect(log).toEqual({
        id: expect.any(String),
        userId: alice.id,
        username: 'alice',
        dateIso: '2026-11-25',
        exerciseName: 'Bench Press',
        notes: 'paused reps',
        sets: [
          { setNumber: 1, weight: 275, reps: 3 },
          { setNumber: 2, weight: 275, reps: 3 },
          { setNumber: 3, weight: 265, reps: 5 },
        ],
      });
    });

    test('exercise name matching is case-insensitive', async () => {
      const alice = await signup('alice');
      const log = await addLog(alice, { ...bench('2026-11-25'), exercise: 'bench press' });
      expect(log.exerciseName).toBe('Bench Press');
    });

    test.each([
      ['no sets', { sets: [] }],
      ['bad date', { date: '2026-02-30' }],
      ['missing weight', { sets: [{ reps: 3 }] }],
      ['negative weight', { sets: [{ weight: -1, reps: 3 }] }],
      ['fractional reps', { sets: [{ weight: 100, reps: 1.5 }] }],
      ['unknown exercise', { exercise: 'Underwater Basket Weaving' }],
    ])('create rejects %s with 400 and saves nothing', async (_name, override) => {
      const alice = await signup('alice');
      const res = await as(alice).post('/logs', { ...bench('2026-11-25'), ...override });
      expect(res.status).toBe(400);
      expect(res.body.error).toEqual(expect.any(String));
      const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM workout_exercises');
      expect(rows[0].n).toBe(0);
    });

    test('an invalid set rolls back the whole log (no partial writes)', async () => {
      const alice = await signup('alice');
      const res = await as(alice).post('/logs', bench('2026-11-25', [{ weight: 100, reps: 5 }, { weight: -1, reps: 5 }]));
      expect(res.status).toBe(400);
      const { rows } = await pool.query('SELECT (SELECT COUNT(*)::int FROM workouts) w, (SELECT COUNT(*)::int FROM workout_sets) s');
      expect(rows[0]).toEqual({ w: 0, s: 0 });
    });

    test('list filters by date, exercise and range, newest first', async () => {
      const alice = await signup('alice');
      await addLog(alice, bench('2026-11-10'));
      await addLog(alice, { ...bench('2026-11-20'), exercise: 'Squat' });
      await addLog(alice, bench('2026-11-25'));
      await addLog(alice, bench('2026-12-02'));

      const all = await as(alice).get('/logs');
      expect(all.body.map((l) => l.dateIso)).toEqual(['2026-12-02', '2026-11-25', '2026-11-20', '2026-11-10']);

      const benchOnly = await as(alice).get('/logs?exercise=bench press');
      expect(benchOnly.body.map((l) => l.exerciseName)).toEqual(['Bench Press', 'Bench Press', 'Bench Press']);

      const oneDay = await as(alice).get('/logs?date=2026-11-20');
      expect(oneDay.body).toHaveLength(1);
      expect(oneDay.body[0].exerciseName).toBe('Squat');

      const november = await as(alice).get('/logs?from=2026-11-01&to=2026-11-30');
      expect(november.body.map((l) => l.dateIso)).toEqual(['2026-11-25', '2026-11-20', '2026-11-10']);
    });

    test('list rejects malformed dates', async () => {
      const alice = await signup('alice');
      for (const q of ['date=nope', 'from=2026-1-1', 'to=2026-13-40']) {
        expect((await as(alice).get(`/logs?${q}`)).status).toBe(400);
      }
    });

    test('lists default to the caller, and another lifter can be viewed by id', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      await addLog(alice, bench('2026-11-25'));
      await addLog(bob, { ...bench('2026-11-26'), exercise: 'Squat' });

      expect((await as(alice).get('/logs')).body.map((l) => l.username)).toEqual(['alice']);
      const bobsLogs = await as(alice).get(`/logs?userId=${bob.id}`);
      expect(bobsLogs.body.map((l) => l.username)).toEqual(['bob']);
      expect((await as(alice).get('/logs?userId=me')).body[0].username).toBe('alice');
      expect((await as(alice).get('/logs?userId=abc')).status).toBe(400);
    });

    test('several exercises on one day share a single date', async () => {
      const alice = await signup('alice');
      await addLog(alice, bench('2026-11-25'));
      await addLog(alice, { ...bench('2026-11-25'), exercise: 'Squat' });
      const dates = await as(alice).get('/logs/dates');
      expect(dates.body.items).toEqual(['2026-11-25']);
      expect((await as(alice).get('/logs?date=2026-11-25')).body).toHaveLength(2);
    });

    describe('dates (the Logs list)', () => {
      const seedEight = async (user) => {
        for (let day = 1; day <= 8; day++) {
          await addLog(user, { ...bench(`2026-11-0${day}`), exercise: day % 2 ? 'Bench Press' : 'Squat' });
        }
      };

      test('paginates 6 per page, newest first', async () => {
        const alice = await signup('alice');
        await seedEight(alice);
        const page1 = await as(alice).get('/logs/dates');
        expect(page1.body).toEqual({
          items: ['2026-11-08', '2026-11-07', '2026-11-06', '2026-11-05', '2026-11-04', '2026-11-03'],
          page: 1,
          pageCount: 2,
        });
        const page2 = await as(alice).get('/logs/dates?page=2');
        expect(page2.body).toEqual({ items: ['2026-11-02', '2026-11-01'], page: 2, pageCount: 2 });
      });

      test('exercise filter only returns dates with that exercise', async () => {
        const alice = await signup('alice');
        await seedEight(alice);
        const res = await as(alice).get('/logs/dates?exercise=Bench Press');
        expect(res.body).toEqual({ items: ['2026-11-07', '2026-11-05', '2026-11-03', '2026-11-01'], page: 1, pageCount: 1 });
      });

      test('empty result still reports one page', async () => {
        const alice = await signup('alice');
        const res = await as(alice).get('/logs/dates');
        expect(res.body).toEqual({ items: [], page: 1, pageCount: 1 });
      });

      test('page past the end returns no items', async () => {
        const alice = await signup('alice');
        await seedEight(alice);
        const res = await as(alice).get('/logs/dates?page=9');
        expect(res.body.items).toEqual([]);
        expect(res.body.pageCount).toBe(2);
      });

      test('only counts the requested lifter', async () => {
        const alice = await signup('alice');
        const bob = await signup('bob');
        await seedEight(alice);
        await addLog(bob, bench('2026-10-01'));
        expect((await as(bob).get('/logs/dates')).body.items).toEqual(['2026-10-01']);
      });
    });

    describe('edit', () => {
      test('updates exercise, date, notes and replaces the sets', async () => {
        const alice = await signup('alice');
        const log = await addLog(alice, bench('2026-11-25', [{ weight: 225, reps: 5 }, { weight: 225, reps: 5 }]));
        const res = await as(alice).put(`/logs/${log.id}`, {
          exercise: 'Squat',
          date: '2026-11-26',
          notes: 'moved',
          sets: [{ weight: 315, reps: 3 }],
        });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ id: log.id, exerciseName: 'Squat', dateIso: '2026-11-26', notes: 'moved' });
        expect(res.body.sets).toEqual([{ setNumber: 1, weight: 315, reps: 3 }]);
        const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM workout_sets');
        expect(rows[0].n).toBe(1);
      });

      test('moving a log removes the now-empty old date', async () => {
        const alice = await signup('alice');
        const log = await addLog(alice, bench('2026-11-25'));
        await as(alice).put(`/logs/${log.id}`, bench('2026-11-27'));
        expect((await as(alice).get('/logs/dates')).body.items).toEqual(['2026-11-27']);
      });

      test('an invalid edit leaves the log unchanged', async () => {
        const alice = await signup('alice');
        const log = await addLog(alice, bench('2026-11-25', [{ weight: 225, reps: 5 }]));
        const res = await as(alice).put(`/logs/${log.id}`, { ...bench('2026-11-25'), sets: [] });
        expect(res.status).toBe(400);
        const after = (await as(alice).get('/logs')).body[0];
        expect(after.sets).toEqual([{ setNumber: 1, weight: 225, reps: 5 }]);
      });

      test("cannot edit someone else's log", async () => {
        const alice = await signup('alice');
        const bob = await signup('bob');
        const log = await addLog(alice, bench('2026-11-25'));
        const res = await as(bob).put(`/logs/${log.id}`, bench('2026-11-25', [{ weight: 999, reps: 1 }]));
        expect(res.status).toBe(403);
        expect((await as(alice).get('/logs')).body[0].sets[0].weight).toBe(225);
      });

      test('unknown and malformed ids', async () => {
        const alice = await signup('alice');
        expect((await as(alice).put('/logs/99999', bench('2026-11-25'))).status).toBe(404);
        expect((await as(alice).put('/logs/abc', bench('2026-11-25'))).status).toBe(400);
      });
    });

    describe('delete', () => {
      test('removes the log, its sets and the empty date', async () => {
        const alice = await signup('alice');
        const log = await addLog(alice, bench('2026-11-25'));
        const res = await as(alice).del(`/logs/${log.id}`);
        expect(res.status).toBe(204);
        expect((await as(alice).get('/logs')).body).toEqual([]);
        expect((await as(alice).get('/logs/dates')).body.items).toEqual([]);
        const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM workout_sets');
        expect(rows[0].n).toBe(0);
      });

      test('keeps the date when another exercise is still logged that day', async () => {
        const alice = await signup('alice');
        const a = await addLog(alice, bench('2026-11-25'));
        await addLog(alice, { ...bench('2026-11-25'), exercise: 'Squat' });
        await as(alice).del(`/logs/${a.id}`);
        expect((await as(alice).get('/logs/dates')).body.items).toEqual(['2026-11-25']);
      });

      test("cannot delete someone else's log; unknown id is 404", async () => {
        const alice = await signup('alice');
        const bob = await signup('bob');
        const log = await addLog(alice, bench('2026-11-25'));
        expect((await as(bob).del(`/logs/${log.id}`)).status).toBe(403);
        expect((await as(alice).get('/logs')).body).toHaveLength(1);
        expect((await as(alice).del('/logs/99999')).status).toBe(404);
        const again = await addLog(alice, bench('2026-11-26'));
        await as(alice).del(`/logs/${again.id}`);
        expect((await as(alice).del(`/logs/${again.id}`)).status).toBe(404);
      });

      test('delete by date removes every exercise and set on that date only', async () => {
        const alice = await signup('alice');
        await addLog(alice, bench('2026-11-25'));
        await addLog(alice, { ...bench('2026-11-25'), exercise: 'Squat' });
        await addLog(alice, bench('2026-11-26'));

        const res = await as(alice).del('/logs/date/2026-11-25');
        expect(res.status).toBe(204);
        expect((await as(alice).get('/logs?date=2026-11-25')).body).toEqual([]);
        expect((await as(alice).get('/logs?date=2026-11-26')).body).toHaveLength(1);
        expect((await as(alice).get('/logs/dates')).body.items).toEqual(['2026-11-26']);

        const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM workout_sets');
        expect(rows[0].n).toBe(1);
      });

      test('delete by date rejects a malformed date', async () => {
        const alice = await signup('alice');
        expect((await as(alice).del('/logs/date/not-a-date')).status).toBe(400);
      });
    });
  });

  describe('feed', () => {
    test("shows other lifters' logs only, newest first, with paging info", async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      const cara = await signup('cara');
      await addLog(alice, bench('2026-11-30'));
      await addLog(bob, bench('2026-11-20'));
      await addLog(cara, { ...bench('2026-11-25'), exercise: 'Deadlift' });

      const res = await as(alice).get('/feed');
      expect(res.status).toBe(200);
      expect(res.body.items.map((l) => [l.username, l.dateIso])).toEqual([
        ['cara', '2026-11-25'],
        ['bob', '2026-11-20'],
      ]);
      expect(Object.prototype.hasOwnProperty.call(res.body.items[0], 'email')).toBe(false);
      expect(res.body).toMatchObject({ page: 1, pageCount: 1 });
    });

    test('pages 10 at a time', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      for (let d = 1; d <= 12; d++) await addLog(bob, bench(`2026-11-${String(d).padStart(2, '0')}`));
      const p1 = await as(alice).get('/feed');
      const p2 = await as(alice).get('/feed?page=2');
      expect(p1.body.items).toHaveLength(10);
      expect(p1.body.pageCount).toBe(2);
      expect(p2.body.items).toHaveLength(2);
    });

    test('is empty when nobody else has logged', async () => {
      const alice = await signup('alice');
      await addLog(alice, bench('2026-11-30'));
      expect((await as(alice).get('/feed')).body).toEqual({ items: [], page: 1, pageCount: 1 });
    });
  });

  describe('users and profiles', () => {
    test('search excludes the caller and matches case-insensitively', async () => {
      const alice = await signup('alice');
      await signup('bob');
      await signup('Bobby');
      const res = await as(alice).get('/users?q=BOB');
      expect(res.body.map((u) => u.username)).toEqual(['bob', 'Bobby']);
      expect((await as(alice).get('/users')).body.map((u) => u.username)).toEqual(['bob', 'Bobby']);
      expect(res.body[0]).toEqual({ userId: expect.any(String), username: 'bob', avatarUri: null, sport: 'Weightlifting' });
      expect(Object.prototype.hasOwnProperty.call(res.body[0], 'email')).toBe(false);
    });

    test('search treats % and _ literally', async () => {
      const alice = await signup('alice');
      await signup('bob');
      expect((await as(alice).get('/users?q=%25')).body).toEqual([]);
      expect((await as(alice).get('/users?q=_ob')).body).toEqual([]);
    });

    test('profile PRs are the heaviest set per lift', async () => {
      const alice = await signup('alice');
      await addLog(alice, bench('2026-11-01', [{ weight: 225, reps: 5 }, { weight: 275, reps: 1 }]));
      await addLog(alice, bench('2026-11-08', [{ weight: 255, reps: 3 }]));
      await addLog(alice, { ...bench('2026-11-09'), exercise: 'Squat', sets: [{ weight: 405, reps: 1 }] });
      await addLog(alice, { ...bench('2026-11-10'), exercise: 'Overhead Press', sets: [{ weight: 135, reps: 5 }] });

      const res = await as(alice).get('/users/me');
      expect(res.body.prs).toEqual({ bench: 275, squat: 405, deadlift: 0 });
      expect(res.body).toMatchObject({ isMe: true, isFollowing: false, username: 'alice', sport: 'Weightlifting', bioTag: 'Tracking workouts' });
      expect(res.body.joinDateIso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    test("viewing another lifter's profile by id", async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      await addLog(bob, { ...bench('2026-11-01'), exercise: 'Deadlift', sets: [{ weight: 500, reps: 1 }] });
      const res = await as(alice).get(`/users/${bob.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ userId: bob.id, username: 'bob', isMe: false });
      expect(res.body.prs.deadlift).toBe(500);
      expect(Object.prototype.hasOwnProperty.call(res.body, 'email')).toBe(false);
    });

    test('unknown or malformed user ids', async () => {
      const alice = await signup('alice');
      expect((await as(alice).get('/users/99999')).status).toBe(404);
      expect((await as(alice).get('/users/abc')).status).toBe(400);
    });

    test('follow toggles on and off and updates counts', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');

      expect((await as(alice).post(`/users/${bob.id}/follow`)).body).toEqual({ isFollowing: true });
      let bobProfile = (await as(alice).get(`/users/${bob.id}`)).body;
      expect(bobProfile).toMatchObject({ isFollowing: true, followersCount: 1 });
      expect((await as(alice).get('/users/me')).body.followingCount).toBe(1);
      expect((await as(bob).get(`/users/${alice.id}`)).body.isFollowing).toBe(false);

      expect((await as(alice).post(`/users/${bob.id}/follow`)).body).toEqual({ isFollowing: false });
      bobProfile = (await as(alice).get(`/users/${bob.id}`)).body;
      expect(bobProfile).toMatchObject({ isFollowing: false, followersCount: 0 });
    });

    test('cannot follow yourself or a user that does not exist', async () => {
      const alice = await signup('alice');
      expect((await as(alice).post(`/users/${alice.id}/follow`)).status).toBe(400);
      expect((await as(alice).post('/users/99999/follow')).status).toBe(404);
    });
  });

  describe('messages', () => {
    test('send returns the message as fromMe', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      const res = await as(alice).post(`/messages/${bob.id}`, { body: '  hello  ' });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ id: expect.any(String), fromMe: true, body: 'hello', createdAtIso: expect.any(String) });
    });

    test.each([
      ['empty', ''],
      ['whitespace', '   '],
      ['too long', 'x'.repeat(1001)],
      ['not a string', 42],
    ])('send rejects a %s body', async (_name, body) => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      expect((await as(alice).post(`/messages/${bob.id}`, { body })).status).toBe(400);
    });

    test('cannot message yourself or a user that does not exist', async () => {
      const alice = await signup('alice');
      expect((await as(alice).post(`/messages/${alice.id}`, { body: 'hi me' })).status).toBe(400);
      expect((await as(alice).post('/messages/99999', { body: 'hi' })).status).toBe(404);
    });

    test('conversation thread is chronological and seen from each side', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      await as(alice).post(`/messages/${bob.id}`, { body: 'first' });
      await as(bob).post(`/messages/${alice.id}`, { body: 'second' });
      await as(alice).post(`/messages/${bob.id}`, { body: 'third' });

      const aliceView = (await as(alice).get(`/messages/${bob.id}`)).body;
      expect(aliceView.map((m) => [m.body, m.fromMe])).toEqual([['first', true], ['second', false], ['third', true]]);
      const bobView = (await as(bob).get(`/messages/${alice.id}`)).body;
      expect(bobView.map((m) => [m.body, m.fromMe])).toEqual([['first', false], ['second', true], ['third', false]]);
    });

    test('unread counts appear in conversations and clear once the chat is opened', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      await as(bob).post(`/messages/${alice.id}`, { body: 'one' });
      await as(bob).post(`/messages/${alice.id}`, { body: 'two' });

      let convos = (await as(alice).get('/conversations')).body;
      expect(convos).toEqual([
        { userId: bob.id, username: 'bob', avatarUri: null, lastMessage: 'two', lastAtIso: expect.any(String), unread: 2 },
      ]);
      expect((await as(bob).get('/conversations')).body[0].unread).toBe(0);

      await as(alice).get(`/messages/${bob.id}`);
      convos = (await as(alice).get('/conversations')).body;
      expect(convos[0].unread).toBe(0);
    });

    test('sending a message does not mark your own unread messages as read', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      await as(bob).post(`/messages/${alice.id}`, { body: 'hey' });
      await as(alice).post(`/messages/${bob.id}`, { body: 'yo' });
      expect((await as(alice).get('/conversations')).body[0].unread).toBe(1);
    });

    test('conversations are ordered by latest message, one row per person', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      const cara = await signup('cara');
      await as(alice).post(`/messages/${bob.id}`, { body: 'to bob' });
      await as(cara).post(`/messages/${alice.id}`, { body: 'from cara' });
      await as(alice).post(`/messages/${bob.id}`, { body: 'to bob again' });

      const convos = (await as(alice).get('/conversations')).body;
      expect(convos.map((c) => [c.username, c.lastMessage])).toEqual([
        ['bob', 'to bob again'],
        ['cara', 'from cara'],
      ]);
    });

    test("a third person's messages never leak into your thread", async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      const cara = await signup('cara');
      await as(bob).post(`/messages/${cara.id}`, { body: 'secret between bob and cara' });
      const res = await as(alice).get(`/messages/${bob.id}`);
      expect(res.body).toEqual([]);
      expect((await as(alice).get('/conversations')).body).toEqual([]);
    });
  });

  describe('misc', () => {
    test('unknown routes return a 404 json error when authenticated', async () => {
      const alice = await signup('alice');
      const res = await as(alice).get('/nope');
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'not found' });
    });

    test('deleting a user removes their data (cascade)', async () => {
      const alice = await signup('alice');
      const bob = await signup('bob');
      await addLog(alice, bench('2026-11-25'));
      await as(alice).post(`/messages/${bob.id}`, { body: 'hi' });
      await as(alice).post(`/users/${bob.id}/follow`);
      await pool.query('DELETE FROM users WHERE id = $1', [alice.id]);
      const { rows } = await pool.query(
        'SELECT (SELECT COUNT(*)::int FROM workouts) w, (SELECT COUNT(*)::int FROM workout_sets) s, (SELECT COUNT(*)::int FROM messages) m, (SELECT COUNT(*)::int FROM follows) f',
      );
      expect(rows[0]).toEqual({ w: 0, s: 0, m: 0, f: 0 });
    });
  });
});
