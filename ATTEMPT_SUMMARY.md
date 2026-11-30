# Attempt Summary (branch `ai-attempt`)

## Goal
A gym social app: users have a profile, track workouts in Logs, filter logs by exercise (for
example bench only), see other lifters' logs, and message them. Every displayed value comes from the
database, with an option to show mock values instead.

## What was built

### Design and specs (`figma_models/`)
- `SPECS.md` written from the five provided PNGs, then extended with proposed views, per-view
  tasks, data contracts, the DB-vs-mock rule (section 12) and the backend schema/API (section 13).
- Eight new mockups in the same style as the originals (generated, not hand-drawn in Figma):
  `logs_filter`, `add_log`, `calendar`, `messages`, `chat`, `explore`, `settings`, `profile_own`.
- Logs bottom controls defined as: calendar button (left) and pagination arrows (right).

### Backend (`backend/`)
- Express API with token auth (scrypt password hashes, HMAC-signed tokens, 7 day expiry).
- PostgreSQL schema: users, exercises, workouts, workout_exercises, workout_sets, follows, messages.
  Created on start with retry while the DB boots.
- Endpoints for auth, exercises, logs (list, dates with paging and exercise filter, create, edit,
  delete), feed, users and profiles (PRs computed from logs), follow toggle, conversations and messages.
- Demo data seeded only when `SEED_DEMO=true` (set in docker-compose).

### Mobile (`mobile/`)
- Twelve views: Login, Sign Up, Menu, Logs (filter chips, pagination, calendar button), Exercise
  Logs, Add/Edit Log, Calendar (browse and date-pick), Profile (own and other), Messages, Chat,
  Explore (feed and users), Settings.
- Shared UI primitives in `Components/ui`, theme tokens in `theme.ts`.
- Data layer in `mobile/data`: one `Api` interface with an HTTP implementation (database) and an
  in-memory mock. Views never import mock data or call `fetch` directly. Mode is switched in
  Settings or from Login.
- docker-compose runs db, backend and mobile (Expo web) with one command.

## How it was checked
- Backend: 119 Jest tests pass (unit, HTTP, and about 60 against a real Postgres). Every endpoint was
  also exercised with curl against Postgres in Docker. The tests found two real bugs (whitespace-only
  notes saved as an empty string, and username search order depending on database collation), both fixed.
- Mobile: `tsc` reports no errors in the new code. In the browser (DB mode) these were confirmed:
  login, Menu, Logs list with the BENCH filter, Profile layout, Add Log, calendar date pick
  returning to the form and saving (Nov 26 log in Postgres and in the Logs list), Messages inbox,
  and sending a chat message.

## Not verified yet
- Mock mode, Explore, the Settings toggle, Edit/Delete, follow/unfollow and the Calendar browse view
  were not exercised in the browser.
- No automated tests for DB-backed endpoints or for the mobile app.
- Browser testing was done through an automation tool on a tab that may also have been used by
  hand at the same time, so a few early results were unreliable and were re-run.

## Known issues and caveats
- Expo reports package versions out of line with SDK 52 (`react-native-safe-area-context`,
  `react-native-screens`, `react-native`); this predates the attempt. `npx expo install --fix`
  would align them.
- The container prints `--non-interactive is not supported` (use `CI=1`); harmless.
- Login has no rate limiting. `AUTH_SECRET` in compose is a dev placeholder.
- Mock and demo data both use fixed November 2026 dates, so the Calendar looks empty in other months.
- Old leftovers are now unused: `Components/CardComponent`, `Components/AppBackground`,
  `Components/Menu/styles.ts` and the stray top-level `mobile/Menu/index.tsx` (which fails to type-check).
- The mockups are approximations of the original design style, not exports from Figma.
- Test data left in the dev database: a `new@example.com` user and a Nov 30 bench log. Reset with
  `docker compose down -v`.
