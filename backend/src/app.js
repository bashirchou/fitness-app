const express = require('express');
const { requireAuth } = require('./auth');
const { uploadDir } = require('./avatars');
const { createIpRateLimiter } = require('./rate-limit');

const app = express();
app.disable('x-powered-by');
app.use(express.json());

// Auth uses a bearer token (no cookies), so a permissive origin is safe by default.
app.use((req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(createIpRateLimiter());

app.get('/', (req, res) => res.json({ name: 'Rivally Fitness' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));

if (String(process.env.AVATAR_STORAGE || 'local').toLowerCase() === 'local') {
  // Profile pictures are public by address so an <Image> can load them without a login header. The
  // file names are 32 random hex characters, so they cannot be guessed, and each upload gets a new name,
  // which is why they can be cached for a year. `nosniff` stops a browser guessing a different file type.
  app.use(
    '/avatars',
    express.static(uploadDir(), {
      index: false,
      fallthrough: false,
      maxAge: '1y',
      immutable: true,
      setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
    }),
  );
}

app.use('/auth', require('./routes/auth'));
app.use(requireAuth);
app.use(require('./routes/ai'));
app.use(require('./routes/logs'));
app.use(require('./routes/users'));
app.use(require('./routes/messages'));

app.use((req, res) => res.status(404).json({ error: 'not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'internal error' });
});

module.exports = app;
