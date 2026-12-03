# Auth Email Flows (Frontend -> Backend -> Database)

This document explains the mechanisms for:

- Forgot password request
- Reset password submission
- Email confirmation

It covers what starts in the frontend, what happens in the backend API, and which rows/tables change in PostgreSQL.

## Overview

The backend implements these endpoints:

- POST /auth/forgot-password
- POST /auth/reset-password
- POST /auth/confirm-email
- POST /auth/resend-confirmation

Email delivery is handled by Resend through backend/src/email.js.

Token storage and state are in PostgreSQL tables created by backend/src/schema.js:

- users.email_confirmed_at
- password_reset_tokens
- email_verification_tokens

Global request guard (all API routes except OPTIONS, / and /health):

- In-memory per-IP limiter in backend/src/rate-limit.js
- Defaults: 120 requests per minute per IP
- Response headers: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset
- 429 responses include Retry-After
- Tuned by env vars: RATE_LIMIT_ENABLED, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_REQUESTS

## 1) Forgot Password

### Frontend

Current UI entry points:

- Web login screen: Forgot password button (webapp/src/pages/AuthPage.tsx)
- Mobile login screen: Forgot password button (mobile/Components/Auth/index.tsx)

Current frontend call shape:

- POST /auth/forgot-password
- body: { email }

### Backend

Route: backend/src/routes/auth.js (POST /auth/forgot-password)

Processing steps:

1. Validate email format.
2. Record request event by client IP.
3. Enforce IP rate limits:
  - 5 requests per minute per IP
  - 30 requests per hour per IP
  - If exceeded: return HTTP 429.
4. Normalize email to lowercase + trimmed.
5. Query users table for a password account (password_hash is not null).
6. If user exists:
   - Generate cryptographically secure token (randomToken).
   - Hash token using hashOpaqueToken(token) with AUTH_SECRET salt context.
  - Enforce per-account send controls:
    - cooldown: no new reset email if one was issued in last 10 minutes
    - daily cap: max 5 reset emails per 24 hours
   - Invalidate prior unused reset tokens for that user (used_at = now()).
   - Insert new row in password_reset_tokens with expires_at = now() + 15 minutes.
   - Send reset email using sendPasswordResetEmail(to, token).
7. If user does not exist:
   - Do a dummy token-hash operation to reduce timing side channels.
8. Return generic success message either way.

### Database writes

Table: password_reset_tokens

- Old active rows for that user are marked used.
- New row inserted with:
  - user_id
  - token_hash
  - expires_at
  - used_at = null

Security behavior:

- API response does not reveal whether the email exists.
- Raw token is never stored, only token hash.
- Requests are throttled by IP and by account-level email send rules.

## 2) Reset Password

### Frontend

Expected call after user clicks email link and enters new password:

- POST /auth/reset-password
- body: { token, password }

Current code has API support wired in web/mobile data layers; UI reset form can be implemented on top.

### Backend

Route: backend/src/routes/auth.js (POST /auth/reset-password)

Processing steps:

1. Validate token shape and password length.
2. Hash submitted token with hashOpaqueToken.
3. Begin DB transaction.
4. Select latest matching token_hash row FOR UPDATE.
5. Reject if missing, expired, or already used.
6. Hash new password using scrypt helper (hashPassword).
7. Update users.password_hash for that user.
8. If email_confirmed_at is null, set it to now() (COALESCE behavior).
9. Mark the matching token used.
10. Mark any other still-unused reset tokens for that user used.
11. Commit and return { ok: true }.

### Database writes

Tables:

- users
  - password_hash updated
  - email_confirmed_at set if previously null
- password_reset_tokens
  - selected token used_at set
  - all other active tokens for that user invalidated

Security behavior:

- Token is single-use.
- Token expires in 15 minutes.
- All concurrent active reset links for same user are invalidated after reset.

## 3) Email Confirmation

### Frontend

The confirmation link includes token in query string:

- /confirm-email?token=...

Current flow is implemented end-to-end. The web app has a dedicated `/confirm-email` page that reads the
token and posts it to the backend.

Expected API call:

- POST /auth/confirm-email
- body: { token }

### Backend

Route: backend/src/routes/auth.js (POST /auth/confirm-email)

Processing steps:

1. Validate token shape.
2. Hash token via hashOpaqueToken.
3. Begin DB transaction.
4. Select latest matching email_verification_tokens row FOR UPDATE.
5. Reject if missing, expired, or already used.
6. Update users.email_confirmed_at = now().
7. Mark selected verification token used.
8. Mark any other still-unused verification tokens for that user used.
9. Commit and return { ok: true }.

### Database writes

Tables:

- users
  - email_confirmed_at set
- email_verification_tokens
  - selected token used_at set
  - other active tokens for same user invalidated

Security behavior:

- Verification token is single-use.
- Token expires in 24 hours.

## 4) Signup Confirmation Trigger

When user signs up via POST /auth/signup:

1. User is inserted.
2. Backend generates email verification token.
3. Token hash stored in email_verification_tokens with 24-hour expiry.
4. Confirmation email is sent asynchronously (errors are logged, signup still succeeds).
5. Account remains pending (`email_confirmed_at` is null), so password login is blocked.

This keeps signup UX responsive while still enabling verification flow.

Login behavior:

- POST /auth/login now checks `email_confirmed_at`.
- If credentials are correct but the account is still pending, backend returns HTTP 403 with
  `please confirm your email before logging in`.

## 5) Resend Confirmation (Pending Accounts)

Endpoint:

- POST /auth/resend-confirmation
- body: { email }

Processing:

1. Validate email format.
2. Record request event by client IP (`resend_confirmation`).
3. Enforce resend IP limits:
  - 5 requests per minute per IP
  - 30 requests per hour per IP
4. If account exists and is still unconfirmed, enforce per-account resend controls:
  - cooldown: 1 resend per 2 minutes
  - daily cap: 10 resends per 24 hours
5. If allowed, invalidate older unused verification tokens and issue/send a new one.
6. Return generic success either way to avoid account enumeration.

## 6) Token Design and Safety

- Raw tokens are random 32-byte values encoded as base64url.
- Stored value is SHA-256 hash of token plus AUTH_SECRET context.
- DB never stores raw token.
- Token checks and state updates occur in transactions with row-level lock on selected token.
- Expiry and single-use checks are enforced at backend, not frontend.
- New verification sends invalidate prior unused verification tokens for the same user.

## 7) Current Frontend Status

Implemented now:

- Forgot password trigger button in web and mobile login.
- API wiring for forgot/reset/confirm in web/mobile data clients.
- API wiring for resend confirmation endpoint.
- Signup confirmation status is backend-driven via users.email_confirmed_at.
- Web routes for `/confirm-email` and `/reset-password` are implemented.
- Signup no longer auto-logs in users; UI shows confirmation notice.

## 8) Files to Review

- backend/src/routes/auth.js
- backend/src/email.js
- backend/src/schema.js
- webapp/src/pages/AuthPage.tsx
- webapp/src/data/api.ts
- webapp/src/data/context.tsx
- mobile/Components/Auth/index.tsx
- mobile/data/httpApi.ts
- mobile/data/DataSource.tsx
