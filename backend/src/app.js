const express = require('express');
const { requireAuth } = require('./auth');

const app = express();
app.disable('x-powered-by');
app.use(express.json());

// Auth uses a bearer token (no cookies), so a permissive origin is safe by default.
app.use((req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/', (req, res) => res.json({ name: 'Fitness App' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/auth', require('./routes/auth'));
app.use(requireAuth);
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
