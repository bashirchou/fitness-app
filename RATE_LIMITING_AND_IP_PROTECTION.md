# Rate Limiting and IP Protection

This document explains:

- What abuse risk we are solving
- Which protections are implemented in this project
- What "IP block" means versus "rate limit"
- Why this project uses the current approach instead of Redis (for now)
- When to upgrade to stronger/distributed mechanisms

## Problem We Are Solving

Authentication endpoints are common abuse targets, especially:

- `POST /auth/forgot-password`
- `POST /auth/login`
- `POST /auth/signup`

Typical abuse patterns:

- Spam floods (many requests quickly)
- Account enumeration attempts
- Email bombing via repeated reset requests
- Resource exhaustion (forcing expensive DB work)

Goal: stop noisy abuse early, reduce DB/email load, and keep normal users unaffected.

## What Is Implemented Right Now

## 1) Global API IP Rate Limiter (Middleware)

File:

- `backend/src/rate-limit.js`
- mounted in `backend/src/app.js`

Behavior:

- One-instance, in-memory per-IP limiter
- Default window: 60 seconds (`RATE_LIMIT_WINDOW_MS`)
- Default max: 120 requests per IP per window (`RATE_LIMIT_MAX_REQUESTS`)
- Returns `429` when exceeded
- Sets headers:
  - `X-RateLimit-Limit`
  - `X-RateLimit-Remaining`
  - `X-RateLimit-Reset`
  - `Retry-After` (on 429)

This protects the entire API surface from bursty traffic.

## 2) Forgot-Password Endpoint Specific Controls

File:

- `backend/src/routes/auth.js`

Additional controls on top of global limiter:

- Per-IP forgot-password cap:
  - 5 requests/minute
  - 30 requests/hour
- Per-account reset-email cooldown:
  - at most one reset email every 10 minutes
- Per-account daily email cap:
  - max 5 reset emails / 24 hours

Storage support:

- `auth_request_events` table in `backend/src/schema.js`
- `password_reset_tokens` table used for cooldown and daily cap checks

## 3) Confirmation Email Send Guard

File:

- `backend/src/routes/auth.js`

Rules:

- If account is already confirmed (`users.email_confirmed_at` not null), do not send another confirmation email
- If unconfirmed account already has an active unexpired verification token, do not send another one

This avoids repeated verification emails and unnecessary noise.

## Rate Limit vs IP Block (Concepts)

## Rate limit

- "Allow up to N requests in a time window"
- Usually temporary and automatic
- Best for handling spikes and normal abuse patterns

## IP block

- "Deny all requests from this IP for a period"
- Stronger and more explicit action
- Better for persistent abusive sources

Current project status:

- Implemented: rate limiting
- Not yet implemented: persistent IP blocklist table with ban windows

That is intentional for a small app to keep operations simple.

## Why We Used This Instead of Redis

For this app size and deployment model, PostgreSQL + in-memory middleware is the pragmatic choice.

Reasons:

- Simpler architecture (no extra infrastructure)
- Lower operational cost and complexity
- Fast enough for a single-instance/small-traffic app
- Easy to reason about and debug in one codebase

Redis is usually chosen when:

- You run multiple backend instances and need shared counters
- You need stricter distributed limits under heavy traffic
- You need high-throughput sliding-window/token-bucket logic

In short:

- Small app / portfolio: current approach is appropriate
- Scale-up phase: migrate limiter state to Redis

## Security and UX Notes

- Forgot-password response remains generic to avoid user enumeration
- Token values are never stored raw; only hashes are stored
- Rate limiting stops many abusive requests before route/database work
- For stronger pre-app protection, add edge/WAF limiting (Cloudflare or provider edge)

## Environment Variables

Global limiter:

- `RATE_LIMIT_ENABLED` (`true` by default; set `false` to disable)
- `RATE_LIMIT_WINDOW_MS` (default `60000`)
- `RATE_LIMIT_MAX_REQUESTS` (default `120`)

Email/auth related (for context):

- `EMAIL_PROVIDER`
- `EMAIL_FROM`
- `RESEND_API_KEY`
- `FRONTEND_URL`

## Upgrade Path (If Abuse Grows)

1. Add edge-level limits (WAF/CDN) before traffic reaches app
2. Add CAPTCHA challenge on repeated forgot-password attempts
3. Add temporary IP ban list (DB table with expires_at)
4. Move counters to Redis for multi-instance consistency
5. Add monitoring/alerts on 429 volume and reset-email volume

This staged path avoids over-engineering too early while keeping a clean path to scale.
