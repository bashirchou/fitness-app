const request = require('supertest');
jest.mock('../src/logs-service', () => ({
  ...jest.requireActual('../src/logs-service'),
  withTransaction: jest.fn(),
}));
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
    expect(res.body).toEqual({ name: 'Rivally Fitness' });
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

  test('admin user creation requires the admin secret', async () => {
    const res = await request(app).post('/auth/admin/users').send({ email: 'new@example.com', password: 'secret1', username: 'newuser' });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('forbidden');
  });

  test('admin user deletion requires the admin secret', async () => {
    const res = await request(app).delete('/auth/admin/users').send({ email: 'new@example.com' });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('forbidden');
  });

  test('POST /ai-generated requires a token', async () => {
    const res = await request(app).post('/ai-generated').send({ text: 'Write a workout plan' });
    expect(res.status).toBe(401);
  });

  test('POST /ai-generated requires a text prompt', async () => {
    const { signToken } = require('../src/auth');
    const token = signToken(1);
    const res = await request(app)
      .post('/ai-generated')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  test('POST /ai-generated calls Gemini and returns generated text', async () => {
    const { signToken } = require('../src/auth');
    const token = signToken(1);
    const savedKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-key';
    const savedFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Try 5 sets of 5.' }] } }] }),
    });
    const { withTransaction } = require('../src/logs-service');
    const client = { query: jest.fn().mockResolvedValue({ rows: [{ count: 0 }] }) };
    withTransaction.mockImplementation((fn) => fn(client));

    try {
      const res = await request(app)
        .post('/ai-generated')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: 'Suggest a bench workout' });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ text: 'Try 5 sets of 5.' });
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('gemini-3.5-flash-lite:generateContent'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ 'x-goog-api-key': 'test-key' }),
        }),
      );
    } finally {
      withTransaction.mockReset();
      global.fetch = savedFetch;
      if (savedKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = savedKey;
    }
  });
});
