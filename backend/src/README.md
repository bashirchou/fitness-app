# backend/src: the server code

Read the files in this order and the whole server makes sense:
`server.js` -> `app.js` -> `auth.js` -> `http.js` -> `db.js` -> `schema.js` -> `logs-service.js` -> `seed.js`.
The URL handlers live in [routes/](routes/README.md).

## `server.js` (the start button)
Runs when you type `npm start`. It does two things in order:
1. `init()` from `schema.js` prepares the database (creates tables if missing).
2. Starts listening for requests on `PORT` (default 8080).

If the database cannot be prepared it prints the error and exits, so Docker can show you something is wrong.

## `app.js` (the front door)
Builds the Express app and decides what happens to each request, in this order:
1. Turn off the `X-Powered-By` header (no need to advertise we use Express).
2. Parse JSON request bodies.
3. Add CORS headers so a website on another address (the Expo web app) is allowed to call the API.
   Answer browser "preflight" `OPTIONS` checks immediately.
4. Public URLs: `/`, `/health`, `/auth/*` (signup and login) and `/avatars/*` (profile pictures, see `avatars.js`).
5. **The gate:** `requireAuth`. Everything below this line needs a valid token.
6. The logs, users and messages routes.
7. Anything left over: a JSON `404 not found`. Any error that was thrown: a JSON error with the right
   status (or a generic `500` that does not leak details).

It only *exports* the app and never listens. That is what lets the tests use it without starting a real server.

## `auth.js` (who are you?)
- `hashPassword` / `verifyPassword`: passwords are never stored. We store a random salt plus the scrypt
  hash of the password. Both are `async` so the slow hashing runs on a worker thread and the server stays
  responsive for other users.
- `signToken` / `verifyToken`: a login token is `payload.signature`. The payload says who you are and
  when the token expires (7 days). The signature is an HMAC made with `AUTH_SECRET`, so nobody can edit
  the payload without us noticing. No database lookup is needed to check a token.
- `requireAuth`: the Express middleware that reads `Authorization: Bearer <token>`, verifies it, puts the
  user id on `req.userId`, or answers `401`.
- `secret()`: uses `AUTH_SECRET`; in production it refuses to start without one; in development it falls
  back to a fixed value.

## `google.js` (check a Google sign-in)
`verifyGoogleToken(idToken)` takes the ID token the app got from Google (a signed note saying "this is
someone@gmail.com") and uses Google's library to check three things: the signature is really Google's,
it was issued for **our** app (`GOOGLE_CLIENT_ID`), and it has not expired. It also requires Google to say
the email is verified. It returns `{ sub, email, name, picture }`, where `sub` is Google's permanent id for
that person. Problems become a plain `401 invalid Google token` (the reason is not leaked), and with no
`GOOGLE_CLIENT_ID` set it answers `503 not configured`. The library is loaded only on first use.

## `http.js` (small helpers)
- `HttpError(status, message)`: throw this anywhere to send that status and message to the client.
- `wrap(fn)`: Express 4 does not catch errors from `async` handlers, so every handler is wrapped to forward them.
- `parsePaging(query, defaultSize)`: reads `?page=&pageSize=`, keeps page at 1 or more and pageSize between 1 and 50.
- `parseId(value)`: accepts only positive whole numbers, otherwise a `400`.
- `isIsoDate(value)`: true only for real dates like `2026-11-30` (rejects `2026-02-30`).

## `db.js` (the phone line to Postgres)
Creates one connection pool from `DATABASE_URL`. Opening connections is slow, so a pool keeps a few open
and shares them. It also tells the `pg` library to hand dates back as plain `'2026-11-30'` strings instead
of JavaScript `Date` objects, which avoids time-zone surprises.

## `schema.js` (the blueprint)
- `SCHEMA`: the SQL that creates every table (`CREATE TABLE IF NOT EXISTS`, so it is safe to run every start).
  - `users` (email/password accounts, and Google accounts: `google_sub` is set and `password_hash` is empty), `exercises`
  - `workouts`: one row per user per day
  - `workout_exercises`: one exercise done on that day. **This is what the app calls a "log".**
  - `workout_sets`: the individual sets (weight x reps) of a log
  - `follows`, `messages`
  - a few indexes so common lookups stay fast
  - at the end, `ALTER TABLE ... IF NOT EXISTS` upgrade lines for Google sign-in, so a database created
    before that feature is upgraded in place without losing data
- `EXERCISES`: the starter list (Bench Press, Squat, Deadlift, Overhead Press, Barbell Row).
- `init()`: creates the tables, inserts the exercises, and, when `SEED_DEMO=true`, the demo data. If the
  database is still starting up it retries up to 20 times, 1.5 seconds apart.

```
user -> workouts (one per day) -> workout_exercises (a log) -> workout_sets
```

## `logs-service.js` (the log logic)
Shared code for working with logs, used by the routes and by the seed script.
- `fetchLogs(filters)`: builds one SQL query from whichever filters you pass (id, user, exclude user,
  exercise, date, from/to, limit/offset) and returns logs with their sets already attached.
- `validateLogInput(body)`: checks and cleans what the app sends (exercise given, real date, 1 to 50 sets,
  weight from 0 to 2000 (0 for unweighted sets), reps a whole number of at least 1, notes up to 500 characters).
- `withTransaction(fn)`: runs several database steps as one unit. If any step fails, all of them are undone.
- `saveLog(client, userId, input, existingId?)`: creates a log, or replaces one when `existingId` is given.
  It finds or creates that day's workout, writes the log, writes all sets in one query, then cleans up.
- `removeEmptyWorkouts`: deletes days that no longer contain any log.

## `avatars.js` (profile pictures)
Everything about uploaded pictures. The files live on disk (`UPLOAD_DIR`, a Docker volume), never in the
database, which only stores the file's path in `users.avatar_url`.
- `detectImageType(buffer)`: decides what a file really is from its **first bytes** (the signatures of JPEG,
  PNG and WebP). The file name and the `Content-Type` the client sent are never trusted, so a text file or an
  SVG (which can hold scripts) renamed to `.png` is refused.
- `saveAvatarFile(buffer)`: checks the type, then saves it as `<32 random hex characters>.<ext>` and returns
  `/avatars/<name>`. The name never contains anything the user typed, so nobody can write to another path.
- `deleteAvatarFile(path)`: deletes a picture, but only if the path looks exactly like one we created. A Google
  photo address or anything odd (like `../`) is ignored.
- `avatarUrl(req, stored)`: turns a stored path into a full address the app can load (`PUBLIC_URL`, or the
  address the request came in on). Other addresses, such as a Google photo, pass through unchanged.
- Limits: 2 MB, and only `image/jpeg`, `image/png`, `image/webp`.

## `seed.js` (demo data)
Only runs when `SEED_DEMO=true` **and** the users table is empty. It creates the user Labib and five other
lifters (Jake, Maria, Sam, Dre, Chloe), a few weeks of logs, one follow and some chat messages. Everyone
shares the demo password `password123`. Labib's weights climb in steps so his PRs come out as
315 / 405 / 495. This is development data, not something to ship.
