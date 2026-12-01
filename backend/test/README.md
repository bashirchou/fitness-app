# backend/test: automated tests

Tests are small programs that call your code and check the answer, so you find out immediately when a
change breaks something. They use **Jest** (the test runner) and **Supertest** (calls the Express app
directly, no real network needed).

## Running them
```
cd backend
npm test                      # unit tests + HTTP tests. The database tests are skipped.
```
To also run the database tests you need a separate database (they wipe their tables!):
```
docker compose exec db psql -U fitness -d postgres -c "CREATE DATABASE fitness_test"   # once
TEST_DATABASE_URL=postgres://fitness:fitness@localhost:5433/fitness_test npm test
```
The database tests refuse to run unless the database name ends in `_test`, so they cannot erase your real data.

## The files

### `unit.test.js`: small pieces, no database
Tests the building blocks one at a time:
- passwords (hashing, wrong password, malformed hashes, hashing does not block other work),
- tokens (round trip, tampered, forged, expired after 7 days, wrong secret, secret required in production),
- `requireAuth` with fake requests,
- the helpers in `http.js` (dates, paging, ids),
- `validateLogInput` with about 18 good and bad inputs.
- `verifyGoogleToken` with a pretend Google library: not configured, cleaned result, every configured
  client id accepted, rejected tokens, unverified email, missing fields.
- the picture helpers: real image detection from bytes (PNG, JPEG, WebP accepted; text, SVG, GIF refused), random
  file names, deleting only our own files (never `../` paths or Google addresses), and building picture links.

### `app.test.js`: the HTTP layer, no database
Calls the app with Supertest and checks things that never reach the database: `/health`, that every
protected URL answers `401` without a token, the CORS headers, malformed JSON, that signup rejects bad input,
and that `/auth/google` needs no token but rejects a missing `idToken` and reports "not configured".

### `api.test.js`: the whole thing with a real database
Each test starts with empty tables and signs up its own users. Groups:
- **auth:** signup, hashed password stored, username generation, duplicates, login, no password leaks.
- **Continue with Google** (Google itself is replaced by a pretend verifier): new user created, no password
  stored, same account on the next sign-in (even if the Google email changed), username rules, a password
  account with the same email is refused and untouched, invalid token, Google-only accounts cannot password
  login, two sign-ins at once make one account, normal signup and login still work.
- **Editing your profile:** every field, partial updates, a new username shows everywhere, taken usernames
  (`409`), 11 kinds of bad input, every listed sport accepted.
- **Profile pictures** (files go to a temporary folder, never the real uploads): upload, loading it with no
  login, correct headers, file type taken from the bytes, others see it, replacing and removing delete the file,
  fake/SVG/GIF/empty/oversized/wrong-type uploads refused, a file just under 2 MB accepted, path tricks on
  `/avatars/` fail, Google photo addresses are left alone, one person's upload never touches another's.
- **logs:** create, filters, paging of dates, edit (including moving a log to another day), delete,
  rollback when a set is invalid, "not your log" (`403`).
- **feed:** only other people's logs, ordering, paging.
- **users and profiles:** search, wildcard safety, PRs, follow and unfollow, counts.
- **messages:** sending, validation, unread counts, privacy between users, ordering.
- **misc:** `404` for unknown URLs and deleting a user removes their data.
