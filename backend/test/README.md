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

### `app.test.js`: the HTTP layer, no database
Calls the app with Supertest and checks things that never reach the database: `/health`, that every
protected URL answers `401` without a token, the CORS headers, malformed JSON, and that signup rejects bad input.

### `api.test.js`: the whole thing with a real database
Each test starts with empty tables and signs up its own users. Groups:
- **auth:** signup, hashed password stored, username generation, duplicates, login, no password leaks.
- **logs:** create, filters, paging of dates, edit (including moving a log to another day), delete,
  rollback when a set is invalid, "not your log" (`403`).
- **feed:** only other people's logs, ordering, paging.
- **users and profiles:** search, wildcard safety, PRs, follow and unfollow, counts.
- **messages:** sending, validation, unread counts, privacy between users, ordering.
- **misc:** `404` for unknown URLs and deleting a user removes their data.
