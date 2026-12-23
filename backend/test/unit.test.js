const { hashPassword, verifyPassword, signToken, verifyToken, requireAuth } = require('../src/auth');
const { HttpError, parsePaging, parseId, isIsoDate } = require('../src/http');
const { validateLogInput } = require('../src/logs-service');

// Pretend to be Google's library so no network is involved.
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn(() => ({ verifyIdToken: mockVerifyIdToken })) }));
const { verifyGoogleToken } = require('../src/google');

describe('verifyGoogleToken', () => {
  const saved = process.env.GOOGLE_CLIENT_ID;
  const ticket = (payload) => ({ getPayload: () => payload });
  const good = { sub: 'g-1', email: ' Gina@Gmail.com ', email_verified: true, name: 'Gina Lift', picture: 'https://img/g.jpg' };

  beforeEach(() => {
    mockVerifyIdToken.mockReset();
    process.env.GOOGLE_CLIENT_ID = 'web-id, ios-id';
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = saved;
  });

  test('is refused (503) when no client id is configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    await expect(verifyGoogleToken('tok')).rejects.toMatchObject({ status: 503 });
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  test('returns a cleaned profile and checks the token against every configured client id', async () => {
    mockVerifyIdToken.mockResolvedValue(ticket(good));
    await expect(verifyGoogleToken('tok')).resolves.toEqual({
      sub: 'g-1',
      email: 'gina@gmail.com',
      name: 'Gina Lift',
      picture: 'https://img/g.jpg',
    });
    expect(mockVerifyIdToken).toHaveBeenCalledWith({ idToken: 'tok', audience: ['web-id', 'ios-id'] });
  });

  test('missing name and picture become null', async () => {
    mockVerifyIdToken.mockResolvedValue(ticket({ sub: 'g-2', email: 'a@b.co', email_verified: true }));
    await expect(verifyGoogleToken('tok')).resolves.toMatchObject({ name: null, picture: null });
  });

  test('a token Google rejects gives a plain 401 without leaking the reason', async () => {
    mockVerifyIdToken.mockRejectedValue(new Error('Wrong recipient, payload audience != requiredAudience'));
    const err = await verifyGoogleToken('tok').catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(401);
    expect(err.message).toBe('invalid Google token');
  });

  test.each([
    ['unverified email', { ...good, email_verified: false }],
    ['no email', { ...good, email: undefined }],
    ['no subject', { ...good, sub: undefined }],
    ['no payload', undefined],
  ])('rejects %s with 401', async (_name, payload) => {
    mockVerifyIdToken.mockResolvedValue(ticket(payload));
    await expect(verifyGoogleToken('tok')).rejects.toMatchObject({ status: 401 });
  });
});

describe('passwords', () => {
  test('hash and verify', async () => {
    const stored = await hashPassword('secret1');
    expect(await verifyPassword('secret1', stored)).toBe(true);
    expect(await verifyPassword('secret2', stored)).toBe(false);
  });

  test('same password hashes differently each time (salted)', async () => {
    expect(await hashPassword('secret1')).not.toBe(await hashPassword('secret1'));
  });

  test('malformed stored hash never verifies', async () => {
    expect(await verifyPassword('secret1', 'garbage')).toBe(false);
    expect(await verifyPassword('secret1', '')).toBe(false);
    expect(await verifyPassword('secret1', 'salt:zz')).toBe(false);
  });

  test('hashing does not block the event loop', async () => {
    let ticks = 0;
    const timer = setInterval(() => ticks++, 1);
    await Promise.all([hashPassword('a'), hashPassword('b'), hashPassword('c')]);
    clearInterval(timer);
    expect(ticks).toBeGreaterThan(0);
  });
});

describe('tokens', () => {
  afterEach(() => jest.restoreAllMocks());

  test('round-trip', () => {
    expect(verifyToken(signToken(42)).sub).toBe(42);
  });

  test('reject tampering and garbage', () => {
    const token = signToken(42);
    const [payload, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 1, exp: Date.now() + 1e9 })).toString('base64url');
    expect(verifyToken(`${token}x`)).toBeNull();
    expect(verifyToken(`${forged}.${sig}`)).toBeNull();
    expect(verifyToken(`${payload}.`)).toBeNull();
    expect(verifyToken('garbage')).toBeNull();
    expect(verifyToken('')).toBeNull();
  });

  test('expire after 7 days', () => {
    const token = signToken(7);
    const realNow = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(realNow + 8 * 24 * 60 * 60 * 1000);
    expect(verifyToken(token)).toBeNull();
  });

  test('a secret is required in production', () => {
    const { NODE_ENV, AUTH_SECRET } = process.env;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.AUTH_SECRET;
      expect(() => signToken(1)).toThrow('AUTH_SECRET');
      process.env.AUTH_SECRET = 'prod-secret';
      expect(verifyToken(signToken(1)).sub).toBe(1);
    } finally {
      process.env.NODE_ENV = NODE_ENV;
      if (AUTH_SECRET === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = AUTH_SECRET;
    }
  });

  test('a token signed with another secret is rejected', () => {
    const { AUTH_SECRET } = process.env;
    try {
      process.env.AUTH_SECRET = 'secret-a';
      const token = signToken(1);
      process.env.AUTH_SECRET = 'secret-b';
      expect(verifyToken(token)).toBeNull();
    } finally {
      if (AUTH_SECRET === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = AUTH_SECRET;
    }
  });
});

describe('profile pictures: helpers', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { detectImageType, saveAvatarFile, deleteAvatarFile, avatarUrl } = require('../src/avatars');

  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x1a, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

  let dir;
  const saved = process.env.UPLOAD_DIR;
  const savedStorage = process.env.AVATAR_STORAGE;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-unit-'));
    process.env.UPLOAD_DIR = dir;
    process.env.AVATAR_STORAGE = 'local';
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    if (saved === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = saved;
    if (savedStorage === undefined) delete process.env.AVATAR_STORAGE;
    else process.env.AVATAR_STORAGE = savedStorage;
  });

  test('detectImageType reads the first bytes, not a file name', () => {
    expect(detectImageType(PNG)).toEqual({ ext: 'png' });
    expect(detectImageType(JPG)).toEqual({ ext: 'jpg' });
    expect(detectImageType(WEBP)).toEqual({ ext: 'webp' });
    for (const bad of [Buffer.alloc(0), Buffer.from('hello'), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), Buffer.from('GIF89a'), Buffer.from('RIFF....WAVE')]) {
      expect(detectImageType(bad)).toBeNull();
    }
  });

  test('saveAvatarFile stores a real image under a random name with the right extension', async () => {
    const stored = await saveAvatarFile(PNG);
    expect(stored).toMatch(/^\/avatars\/[0-9a-f]{32}\.png$/);
    expect(fs.readFileSync(path.join(dir, path.basename(stored)))).toEqual(PNG);
    expect(await saveAvatarFile(PNG)).not.toBe(stored);
  });

  test('saveAvatarFile refuses anything that is not an image and writes nothing', async () => {
    await expect(saveAvatarFile(Buffer.from('<script>alert(1)</script>'))).rejects.toMatchObject({ status: 415 });
    expect(fs.existsSync(dir) ? fs.readdirSync(dir) : []).toEqual([]);
  });

  test('deleteAvatarFile removes our own files and ignores everything else', async () => {
    const stored = await saveAvatarFile(JPG);
    const keep = path.join(dir, 'keep.txt');
    fs.writeFileSync(keep, 'x');
    for (const other of [null, undefined, '', 'https://lh3.googleusercontent.com/a/photo', '/avatars/../keep.txt', '/avatars/keep.txt', '../keep.txt']) {
      await deleteAvatarFile(other);
    }
    expect(fs.existsSync(keep)).toBe(true);
    expect(fs.existsSync(path.join(dir, path.basename(stored)))).toBe(true);
    await deleteAvatarFile(stored);
    expect(fs.existsSync(path.join(dir, path.basename(stored)))).toBe(false);
    await expect(deleteAvatarFile(stored)).resolves.toBeUndefined();
  });

  test('avatarUrl: nothing stays null, outside addresses pass through, ours become full addresses', () => {
    const req = { protocol: 'http', get: () => 'localhost:8080' };
    const name = `${'a'.repeat(32)}.jpg`;
    const savedUrl = process.env.PUBLIC_URL;
    try {
      delete process.env.PUBLIC_URL;
      expect(avatarUrl(req, null)).toBeNull();
      expect(avatarUrl(req, 'https://lh3.googleusercontent.com/a/x')).toBe('https://lh3.googleusercontent.com/a/x');
      expect(avatarUrl(req, `/avatars/${name}`)).toBe(`http://localhost:8080/avatars/${name}`);
      process.env.PUBLIC_URL = 'https://api.example.com/';
      expect(avatarUrl(req, `/avatars/${name}`)).toBe(`https://api.example.com/avatars/${name}`);
    } finally {
      if (savedUrl === undefined) delete process.env.PUBLIC_URL;
      else process.env.PUBLIC_URL = savedUrl;
    }
  });
});

describe('requireAuth', () => {
  const run = (header) => {
    const req = { get: () => header };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();
    requireAuth(req, res, next);
    return { req, res, next };
  };

  test('sets req.userId and calls next for a valid bearer token', () => {
    const { req, next, res } = run(`Bearer ${signToken(5)}`);
    expect(next).toHaveBeenCalled();
    expect(req.userId).toBe(5);
    expect(res.status).not.toHaveBeenCalled();
  });

  test.each([undefined, '', 'Bearer', 'Token abc', `Basic ${signToken(5)}`])('rejects header %p', (header) => {
    const { res, next } = run(header);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe('http helpers', () => {
  test('isIsoDate', () => {
    expect(isIsoDate('2026-11-30')).toBe(true);
    expect(isIsoDate('2024-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('2026-1-1')).toBe(false);
    expect(isIsoDate('not a date')).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
    expect(isIsoDate(20261130)).toBe(false);
  });

  test('parsePaging defaults, clamps and ignores junk', () => {
    expect(parsePaging({})).toEqual({ page: 1, pageSize: 6, offset: 0 });
    expect(parsePaging({}, 10).pageSize).toBe(10);
    expect(parsePaging({ page: '3', pageSize: '5' })).toEqual({ page: 3, pageSize: 5, offset: 10 });
    expect(parsePaging({ page: '0' }).page).toBe(1);
    expect(parsePaging({ page: '-4' }).page).toBe(1);
    expect(parsePaging({ page: 'abc' }).page).toBe(1);
    expect(parsePaging({ pageSize: '9999' }).pageSize).toBe(50);
    expect(parsePaging({ pageSize: '0' }).pageSize).toBe(6);
  });

  test('parseId accepts positive integers only', () => {
    expect(parseId('12')).toBe(12);
    for (const bad of ['0', '-1', '1.5', 'abc', '', undefined]) {
      expect(() => parseId(bad)).toThrow(HttpError);
    }
  });
});

describe('validateLogInput', () => {
  const valid = { exercise: ' Bench Press ', date: '2026-11-30', notes: '  felt good ', sets: [{ weight: '275', reps: 3 }] };

  test('normalises a valid log', () => {
    expect(validateLogInput(valid)).toEqual({
      exercise: 'Bench Press',
      date: '2026-11-30',
      notes: 'felt good',
      sets: [{ weight: 275, reps: 3 }],
      visibility: 'public',
    });
  });

  test('empty notes become null', () => {
    expect(validateLogInput({ ...valid, notes: '   ' }).notes).toBeNull();
    expect(validateLogInput({ ...valid, notes: undefined }).notes).toBeNull();
  });

  test.each([0, '0', 228, 2000])('accepts weight %s', (weight) => {
    expect(validateLogInput({ ...valid, sets: [{ weight, reps: 3 }] }).sets[0].weight).toBe(Number(weight));
  });

  test.each([
    ['missing body', undefined],
    ['blank exercise', { ...valid, exercise: '  ' }],
    ['non-string exercise', { ...valid, exercise: 5 }],
    ['bad date', { ...valid, date: '2026-02-30' }],
    ['no date', { ...valid, date: undefined }],
    ['notes too long', { ...valid, notes: 'x'.repeat(501) }],
    ['no sets', { ...valid, sets: [] }],
    ['sets not an array', { ...valid, sets: 'nope' }],
    ['too many sets', { ...valid, sets: Array.from({ length: 51 }, () => ({ weight: 1, reps: 1 })) }],
    ['missing weight', { ...valid, sets: [{ reps: 3 }] }],
    ['null weight', { ...valid, sets: [{ weight: null, reps: 3 }] }],
    ['blank weight', { ...valid, sets: [{ weight: ' ', reps: 3 }] }],
    ['boolean weight', { ...valid, sets: [{ weight: false, reps: 3 }] }],
    ['negative weight', { ...valid, sets: [{ weight: -5, reps: 3 }] }],
    ['huge weight', { ...valid, sets: [{ weight: 2001, reps: 3 }] }],
    ['non-numeric weight', { ...valid, sets: [{ weight: 'heavy', reps: 3 }] }],
    ['fractional reps', { ...valid, sets: [{ weight: 100, reps: 2.5 }] }],
    ['zero reps', { ...valid, sets: [{ weight: 100, reps: 0 }] }],
    ['null set', { ...valid, sets: [null] }],
  ])('rejects %s', (_name, body) => {
    expect(() => validateLogInput(body)).toThrow(HttpError);
  });

  test('errors carry status 400', () => {
    try {
      validateLogInput({ ...valid, sets: [] });
    } catch (err) {
      expect(err.status).toBe(400);
    }
    expect.assertions(1);
  });
});
