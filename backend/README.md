# Backend

The server side of the app. It is a small web server (Node.js + Express) that stores everything in
a PostgreSQL database and answers requests from the mobile app with JSON.

Think of it as a waiter: the app (the customer) asks for something ("give me my bench logs"), the
backend checks who is asking, fetches it from the database (the kitchen) and hands it back.

## Folder map
| Path | What is in it |
|---|---|
| `src/` | All the server code. See [src/README.md](src/README.md). |
| `src/routes/` | One file per group of URLs (auth, logs, users, messages). See [src/routes/README.md](src/routes/README.md). |
| `test/` | Automated tests. See [test/README.md](test/README.md). |
| `Dockerfile` | Recipe for packaging the server into a container. |
| `.dockerignore` | Files the Docker build must skip. |
| `package.json` | The project's name, scripts and the libraries it depends on. |

## The files in this folder

### `package.json`
- **Scripts:** `npm start` runs the server, `npm run dev` runs it and restarts when you edit a file,
  `npm test` runs the tests.
- **Dependencies:** `express` (web server), `pg` (talks to PostgreSQL) and `google-auth-library` (checks
  Google sign-in tokens). Only three on purpose.
- **Dev dependencies:** `jest` (test runner) and `supertest` (lets tests call the server without a network).
- Anything else you need (password hashing, tokens) comes from Node itself.

### `Dockerfile`
Builds the image the server runs in:
1. Start from a small Node 22 image.
2. Copy `package*.json` first and run `npm ci --omit=dev`. Doing this before copying the code means
   Docker can reuse the installed libraries when only the code changed.
3. Copy `src/`, create `/app/uploads` owned by the `node` user (where profile pictures are saved, and where
   docker-compose attaches the `uploads` volume so they survive rebuilds), run as that unprivileged `node` user
   (not root), and start `node src/server.js` on port 8080.

### `.dockerignore`
Tells Docker not to copy `node_modules` (the image installs its own) or any `.env` file (so secrets
cannot end up inside an image). Tests are not in the image either, because the Dockerfile only copies `src/`.

## Settings (environment variables)
| Name | Meaning | Where it is set |
|---|---|---|
| `DATABASE_URL` | How to connect to Postgres | `docker-compose.yml` |
| `AUTH_SECRET` | Secret used to sign login tokens. **Required in production.** | `docker-compose.yml` (dev placeholder) |
| `GOOGLE_CLIENT_ID` | Google OAuth client id(s), comma separated. Empty turns Google sign-in off. | shell, when starting compose |
| `AVATAR_STORAGE` | Avatar storage backend: `local` (default) or `r2`. | optional |
| `UPLOAD_DIR` | Folder for uploaded profile pictures (default `./uploads`) | the `Dockerfile` (`/app/uploads`) |
| `R2_ACCOUNT_ID` | Cloudflare account id used for the R2 API endpoint (`<account>.r2.cloudflarestorage.com`). Required when `AVATAR_STORAGE=r2`. | optional |
| `R2_BUCKET` | R2 bucket name for avatar objects. Required when `AVATAR_STORAGE=r2`. | optional |
| `R2_ACCESS_KEY_ID` | R2 access key id. Required when `AVATAR_STORAGE=r2`. | optional |
| `R2_SECRET_ACCESS_KEY` | R2 secret access key. Required when `AVATAR_STORAGE=r2`. | optional |
| `R2_PUBLIC_URL` | Public base URL used to serve avatar files. Required when `AVATAR_STORAGE=r2`. | optional |
| `AVATAR_CHANGES_PER_DAY` | Per-account profile-picture change cap in a rolling 24-hour window (default `5`). | optional |
| `PUBLIC_URL` | Public address of the API, used to build picture links. Default: the address the request came in on. | optional, set when deployed behind a proxy |
| `EMAIL_PROVIDER` | Keep as `resend` for this project. | optional |
| `EMAIL_FROM` | Sender shown to users, for example `MyApp <onboarding@resend.dev>` for testing. | optional |
| `FRONTEND_URL` | Frontend base URL used in reset/confirm links. Example: `https://myapp.com` | optional |
| `RESEND_API_KEY` | Resend API key for email delivery. | optional |
| `RATE_LIMIT_ENABLED` | Global IP limiter toggle (`true` by default, set `false` to disable). | optional |
| `RATE_LIMIT_WINDOW_MS` | Window length for global API IP limiter (default `60000` = 1 minute). | optional |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per IP per window for global API limiter (default `120`). | optional |
| `SEED_DEMO` | `true` fills an empty database with demo users and logs | `docker-compose.yml` |
| `PORT` | Port to listen on (default 8080) | optional |
| `CORS_ORIGIN` | Which website may call the API (default: any) | optional |
| `TEST_DATABASE_URL` | Database for the integration tests (name must end in `_test`) | you, when testing |
| `GEMINI_API_KEY` | Google Gemini API key used by the AI endpoint | Render secret / optional locally |
| `GEMINI_MODEL` | Gemini model name (default: `gemini-3.5-flash-lite`) | optional |

## Email options

This project now uses Resend for auth emails.

For local testing without a domain, set:

- `EMAIL_PROVIDER=resend`
- `EMAIL_FROM=onboarding@resend.dev`
- `RESEND_API_KEY=<your-key>`

## Abuse protection

This backend includes two layers:

1. Global API IP limiter (in-memory, single instance):
   - default: 120 requests per IP per minute.
   - headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
   - 429 responses include `Retry-After`.
2. Auth-specific controls in forgot-password flow:
   - IP throttle: 5/minute and 30/hour.
   - Per-account cooldown: one reset email per 10 minutes.
   - Per-account daily cap: 5 reset emails per 24 hours.
3. Email verification resend controls:
   - Password login is blocked until `email_confirmed_at` is set.
   - Pending users can request/resend confirmation emails.
   - Resend IP throttle: 5/minute and 30/hour.
   - Per-account resend cooldown: one verification email per 2 minutes.
   - Per-account resend daily cap: 10 verification emails per 24 hours.
4. Avatar change controls:
   - Per-account cap on avatar set/remove operations.
   - Default: 5 avatar changes per rolling 24 hours.
   - Limit is configurable through `AVATAR_CHANGES_PER_DAY`.

Avatar storage:
- `AVATAR_STORAGE=local`: keeps avatar files on backend disk and serves them from `/avatars`.
- `AVATAR_STORAGE=r2`: uploads avatar files to Cloudflare R2 and returns URL-based avatars using `R2_PUBLIC_URL`.

## The API at a glance
Everything except the first five rows needs a login token (`Authorization: Bearer <token>`).

| Method and URL | What it does |
|---|---|
| `GET /health` | Is the server up? |
| `POST /auth/signup` | Create a pending account and send confirmation email |
| `POST /auth/login` | Log in with email/password (only after email confirmation) |
| `POST /auth/resend-confirmation` | Resend confirmation email for pending accounts (rate-limited) |
| `POST /auth/google` | Log in or sign up with a Google ID token |
| `GET /avatars/<file>` | A profile picture (public, so an image tag can load it) |
| `GET /exercises` | List of exercise names |
| `GET /logs` | Logs, filterable by user, exercise, date, date range |
| `GET /logs/dates` | The dates that have logs (the Logs list), paged, filterable by exercise |
| `POST /logs`, `PUT /logs/:id`, `DELETE /logs/:id` | Add, edit, delete one of your logs |
| `GET /feed` | Other lifters' recent logs |
| `GET /users`, `GET /users/:id` | Search lifters, view a profile (`me` for yourself) |
| `POST /users/:id/follow` | Follow or unfollow |
| `GET /sports`, `PATCH /users/me` | Sports list; edit your username, sport and about text |
| `PUT /users/me/avatar`, `DELETE /users/me/avatar` | Upload (raw jpeg/png/webp, max 2 MB) or remove your profile picture (rate-limited per account) |
| `GET /conversations`, `GET /messages/:userId`, `POST /messages/:userId` | Inbox, one chat, send a message |
| `POST /ai-generated` | Send `{"text":"your prompt"}` with a login bearer token; returns `{"text":"Gemini's reply"}` |
