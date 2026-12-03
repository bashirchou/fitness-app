# mobile/data: where the screens get their data

The key idea: **screens never know where data comes from.** They call methods like `api.getLogs()` and
get an answer. Behind that sit two interchangeable engines:

```
Screen -> useDataSource().api -+-> httpApi.ts  -> backend -> PostgreSQL   (database mode)
                               +-> mockApi.ts  -> sample data in memory   (mock mode)
```

Both return exactly the same shapes, so every screen works in both modes. No screen imports mock data or
calls `fetch` by itself.

## `types.ts` (the vocabulary)
- Data shapes: `LogEntry`, `SetEntry`, `Profile`, `UserSummary`, `Conversation`, `Message`, `Session`, `Paged<T>`.
- **`Api`**: the list of everything a screen can ask for (log in, log in with Google, get logs, save a log, get the feed, search
  users, get a profile, follow, get conversations, send a message, check the server is up).
  Both engines must implement all of it.
  Password sign-up now returns a confirmation notice and does not create an authenticated session until
  email verification is completed.
- `LOG_FILTERS`: the chips on the Logs screen (ALL, BENCH, SQUAT, DEADLIFT) and the exercise each one means.
- `LOG_PAGE_SIZE`: 6 dates per page.

## `httpApi.ts` (database mode)
Sends real requests to the backend with `fetch`.
- Adds the login token to every request.
- Turns failures into readable errors: the server's own message (like "invalid email or password"), or
  "Cannot reach the server" if the network request fails.
- `query()` builds `?a=1&b=2` strings and skips empty values.
- Profile photos: `setAvatar` fetches the chosen picture as a file and sends it as the raw request body
  (`image/jpeg`); the other profile calls (`getSports`, `updateProfile`, `removeAvatar`) are ordinary requests.

## `mockApi.ts` (mock mode)
Pretends to be the backend using plain arrays in memory.
- Starts with the same kind of data as the database seed: Labib, five other lifters, logs, follows and chats.
- Adding, editing, deleting, following and messaging all work, but only until you reload the page. It never
  touches the database.
- Any email and password logs you in as Labib, and so does "Continue with Google" (no Google involved).
- Mock sign-up mirrors backend behavior by returning a "confirm your email" notice instead of logging in.
- Editing your profile works with the same rules as the backend (username, sport, about). A chosen photo is
  only remembered for the session; nothing is uploaded.

## `DataSource.tsx` (the switch)
A React "context": a box of shared values any screen can read with `useDataSource()`.
- Holds the mode (`db` or `mock`), the login session, the API address and the chosen `api` engine.
- `login`, `loginWithGoogle`, `logout` update the session.
- `signup` returns a notice string for pending verification.
- Changing mode **signs you out** first, so data from one mode can never leak into the other.
- The login token lives in memory only, so refreshing the page logs you out.
- Initial mode and address come from `EXPO_PUBLIC_DATA_SOURCE` and `EXPO_PUBLIC_API_URL`.

## `useLoad.ts` (fetch when the screen opens)
`useLoad(() => api.getLogs(...), [api, ...])` runs the loader when the screen appears **and each time you
come back to it** (so a list updates after you add a log). It returns `{ data, loading, error, reload }`.
If you ask for something new before the old answer arrives, the old answer is ignored.

## `useDebounced.ts` (wait until typing stops)
`useDebounced(text, 300)` gives you the text only after 300 ms of no typing. Search boxes use it so one request
is sent when you pause, not one per keystroke.

## `photo.ts` (take or choose a profile photo)
`pickSquarePhoto('camera' | 'library')` does everything on the phone before an upload:
1. On phones it asks for camera permission (browsers ask by themselves; the photo library needs none).
2. Opens the camera or photo library with square cropping.
3. Crops the result to a centred square, shrinks it to 400 x 400 px and saves it as a JPEG, so uploads stay small
   and the server always receives a JPEG.
4. Returns the new file's address, or `null` if the person cancelled.

## `format.ts` (dates and times for people)
- `formatDate('2026-11-25')` gives `November 25 2026`; `formatShortDate` gives `Nov 25 2026`.
- `monthName(10)` gives `November` (0 is January).
- `toIso`, `todayIso`, `monthRange`: build and compare dates in the `YYYY-MM-DD` form the API uses.
- `relativeTime`: `now`, `5m`, `3h`, `Tue`, `Nov 20` for chat lists.
- `clockTime`: `14:32` for chat bubbles.
- `formatSet(275, 3)` gives `275 x 3`.
