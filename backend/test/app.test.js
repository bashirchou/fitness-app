const request = require('supertest');
const app = require('../src/app');

// These tests never touch the database.
describe('app basics', () => {
  test('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('GET / returns the app name', async () => {
    const res = await request(app).get('/');
    expect(res.body).toEqual({ name: 'Fitness App' });
  });

  test.each(['/logs', '/logs/dates', '/feed', '/conversations', '/users', '/users/me', '/exercises', '/sports', '/messages/1'])(
    'GET %s requires a token',
    async (path) => {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'unauthorized' });
    },
  );

  test.each(['POST /logs', 'PUT /logs/1', 'DELETE /logs/1', 'POST /users/1/follow', 'POST /messages/1', 'PATCH /users/me', 'PUT /users/me/avatar', 'DELETE /users/me/avatar'])(
    '%s requires a token',
    async (route) => {
      const [method, path] = route.split(' ');
      const res = await request(app)[method.toLowerCase()](path);
      expect(res.status).toBe(401);
    },
  );

  test('rejects a bad token', async () => {
    const res = await request(app).get('/logs').set('Authorization', 'Bearer nope');
    expect(res.status).toBe(401);
  });

  test('answers CORS preflight and sets CORS headers', async () => {
    const preflight = await request(app).options('/logs');
    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-headers']).toContain('Authorization');
    expect(preflight.headers['access-control-allow-methods']).toContain('DELETE');
    const normal = await request(app).get('/health');
    expect(normal.headers['access-control-allow-origin']).toBe('*');
  });

  test('malformed JSON returns 400 json', async () => {
    const res = await request(app).post('/auth/login').set('Content-Type', 'application/json').send('{not json');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test.each([
    [{ email: 'nope', password: 'secret1' }, 'valid email'],
    [{ email: 'a@b.co', password: '123' }, 'at least 6'],
    [{ email: 'a@b.co', password: 'secret1', username: 'x' }, 'username'],
    [{ email: 'a@b.co', password: 'secret1', username: 'has space' }, 'username'],
    [{}, 'valid email'],
  ])('signup validates %j before touching the database', async (body, message) => {
    const res = await request(app).post('/auth/signup').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(message);
  });

  test('login requires email and password strings', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'a@b.co' });
    expect(res.status).toBe(400);
  });

  test('Google sign-in needs no token, rejects a missing idToken, and says when it is not configured', async () => {
    const saved = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    try {
      for (const body of [{}, { idToken: '' }, { idToken: 42 }, { idToken: 'x'.repeat(5001) }]) {
        expect((await request(app).post('/auth/google').send(body)).status).toBe(400);
      }
      const res = await request(app).post('/auth/google').send({ idToken: 'abc' });
      expect(res.status).toBe(503);
      expect(res.body.error).toContain('not configured');
    } finally {
      if (saved !== undefined) process.env.GOOGLE_CLIENT_ID = saved;
    }
  });
});
