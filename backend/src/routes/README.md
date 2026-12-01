# backend/src/routes: the URLs

A "route" is one URL the app can call. Each file here groups related URLs and exports an Express router
that `app.js` plugs in. Each handler follows the same shape: read the request, check it, ask the database,
send JSON back.

## `auth.js` (no token needed)
- **`POST /auth/signup`** with `{ email, password, username? }`
  - Checks the email looks valid and the password has at least 6 characters.
  - If you do not send a username, it uses the part of the email before the `@`. If that is taken it adds
    three random digits and tries again (up to 5 times).
  - Duplicate email or username gives `409`. Success gives `201` and `{ token, user }`.
- **`POST /auth/login`** with `{ email, password }`
  - Email is case-insensitive.
  - Wrong password and unknown email give the **same** `401` message, so nobody can use it to find out
    which emails have accounts. Unknown emails also still run one password check so the response time
    does not give it away either.

- **`POST /auth/google`** with `{ idToken }` ("Continue with Google")
  1. `google.js` verifies the token with Google.
  2. If that Google person has signed in before (matched on Google's permanent id, not the email), they are
     logged in: `200` and `{ token, user }`.
  3. Otherwise a user is created (`201`): email from Google, username from their Google name (letters,
     numbers, underscores, up to 20, with 3 random digits added if taken), profile photo from Google, no password.
  4. If a **password** account already has that email it answers `409 this email already has a password
     account` and changes nothing. Accounts are never merged automatically: password sign-ups are not
     email-verified, so merging would let someone pre-register another person's email and keep access.
  5. No `idToken` is `400`, a bad or unverified token is `401`, no `GOOGLE_CLIENT_ID` is `503`.
  - Google-only accounts have no password, so email and password login for them always fails with the same `401`.

## `logs.js`
- **`GET /exercises`**: the exercise names.
- **`GET /logs`**: logs, newest first. Optional `userId` (a number or `me`), `exercise`, `date`, `from`, `to`.
  Anyone can view anyone's logs, since this is a social app.
- **`GET /logs/dates`**: the list on the Logs screen. Returns `{ items, page, pageCount }` where items are
  dates (`2026-11-25`), 6 per page, optionally only dates that have the given `exercise`. The count and the
  page of dates are fetched at the same time.
- **`POST /logs`**: add a log. Everything is saved in one transaction, so an invalid set means nothing is saved.
- **`PUT /logs/:id`** and **`DELETE /logs/:id`**: only the owner can change or delete a log
  (`404` if it does not exist, `403` if it is someone else's).
- **`GET /feed`**: other lifters' logs, newest first, 10 per page, never your own.

## `users.js`
- **`GET /users?q=`**: search lifters by name (not yourself), case-insensitive, sorted A to Z. The `%` and
  `_` characters are treated as normal letters, not search wildcards.
- **`GET /users/:id`** (or `/users/me`): a profile with sport, join date, follower counts, whether you follow
  them, `isMe`, and PRs. A PR is the heaviest set ever logged for bench, squat and deadlift.
- **`POST /users/:id/follow`**: toggles follow. Returns `{ isFollowing }`. You cannot follow yourself.
- **`GET /sports`**: the sports you can pick (Weightlifting, Powerlifting, Bodybuilding, CrossFit, Running,
  Cycling, Swimming, Yoga, Other).
- **`PATCH /users/me`** with any of `{ username, sport, bioTag }`: edits your own profile text. Only the fields
  you send change. Username must be 2 to 24 letters, numbers or underscores (`409` if taken), the sport must be
  on the list, "about" is 1 to 60 characters. Returns the updated profile.
- **`PUT /users/me/avatar`**: upload your picture. The request body is the raw image, not a form. `415` if it
  is not really a JPEG, PNG or WebP (decided from the file's bytes), `413` over 2 MB. The old picture's file is
  deleted. Returns the updated profile with the new picture address.
- **`DELETE /users/me/avatar`**: removes your picture (and its file). Returns the updated profile.

All the profile endpoints share one `loadProfile` function, so a profile always has the same shape.

## `messages.js`
- **`GET /conversations`**: one row per person you have talked to, with the last message, when it was
  sent, and how many of their messages you have not read. Newest conversation first.
- **`GET /messages/:userId`**: the chat with one person, oldest first (last 200). Opening it marks their
  messages to you as read. It only ever returns messages between you and that person.
- **`POST /messages/:userId`** with `{ body }`: sends a message (1 to 1000 characters, not to yourself, the
  other user must exist).
