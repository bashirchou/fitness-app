const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120);
const ENABLED = process.env.RATE_LIMIT_ENABLED !== 'false';

// One-instance, in-memory IP limiter for broad abuse protection.
const buckets = new Map();

function clientIp(req) {
  const forwarded = req.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0].trim();
    if (first) return first;
  }
  return req.ip || 'unknown';
}

function shouldSkip(req) {
  if (req.method === 'OPTIONS') return true;
  if (req.path === '/' || req.path === '/health') return true;
  return false;
}

function cleanup(now) {
  for (const [ip, bucket] of buckets) {
    if (now - bucket.windowStart >= WINDOW_MS) buckets.delete(ip);
  }
}

function createIpRateLimiter() {
  return (req, res, next) => {
    if (!ENABLED || process.env.NODE_ENV === 'test' || shouldSkip(req)) return next();

    const now = Date.now();
    const ip = clientIp(req);
    const bucket = buckets.get(ip) || { count: 0, windowStart: now };

    if (now - bucket.windowStart >= WINDOW_MS) {
      bucket.windowStart = now;
      bucket.count = 0;
    }

    bucket.count += 1;
    buckets.set(ip, bucket);

    const remaining = Math.max(0, MAX_REQUESTS - bucket.count);
    const resetInMs = Math.max(0, WINDOW_MS - (now - bucket.windowStart));
    res.set('X-RateLimit-Limit', String(MAX_REQUESTS));
    res.set('X-RateLimit-Remaining', String(remaining));
    res.set('X-RateLimit-Reset', String(Math.ceil(resetInMs / 1000)));

    if (bucket.count > MAX_REQUESTS) {
      res.set('Retry-After', String(Math.ceil(resetInMs / 1000)));
      return res.status(429).json({ error: 'too many requests, try again later' });
    }

    if (buckets.size > 2000) cleanup(now);
    return next();
  };
}

module.exports = { createIpRateLimiter };
