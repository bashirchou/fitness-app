const { hashPassword, verifyPassword, signToken, verifyToken, requireAuth } = require('../src/auth');
const { HttpError, parsePaging, parseId, isIsoDate } = require('../src/http');
const { validateLogInput } = require('../src/logs-service');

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
    });
  });

  test('empty notes become null', () => {
    expect(validateLogInput({ ...valid, notes: '   ' }).notes).toBeNull();
    expect(validateLogInput({ ...valid, notes: undefined }).notes).toBeNull();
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
    ['zero weight', { ...valid, sets: [{ weight: 0, reps: 3 }] }],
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
