# mobile/Components: one folder per screen

Each folder has an `index.tsx` that is the screen. Every screen is built from the shared pieces in
[ui/](ui/README.md) and gets its data from `useDataSource().api`. `navigation` and `route` are passed in by
React Navigation: `navigation.navigate("Name", params)` opens a screen, `route.params` reads what was passed to it.

## How you move around
```
Login -> Menu -> Logs --------------> ExerciseLogs --EDIT--> AddLog
          |        |  \--+ new-------> AddLog <--date--> Calendar (pick mode)
          |        \--calendar button-> Calendar --open--> ExerciseLogs
          |--> Calendar
          |--> Explore ---------> Profile (other user) --> Chat
          |--> Profile (you) ---> Messages --> Chat
          |                  \--> Settings
          \--> Messages
```

## Screens

### `Login/` and `SignUp/`
Two tiny files that both render `Auth/`, with `kind="login"` or `kind="signup"`.

### `Auth/`
The shared login and sign-up form: email, password, a link to switch between the two, an "or" divider with
**Continue with Google**, and a link to Settings that shows the current data source. In database mode it
checks the email looks real and the password is filled in (6 or more characters for sign-up). In mock mode it
accepts anything. Success goes to `Menu`. The page scrolls on short screens.

- `Auth/index.tsx` is the form.
- `Auth/GoogleButton.tsx` is the white Google button. It has three behaviours: in mock mode it signs in as the
  mock user; in database mode with no Google client id it shows "Google sign-in is not set up yet"; with a
  client id it opens Google's sign-in, receives an ID token and hands it to the form, which sends it to the
  backend. The app never sees a Google password. The G is a plain tile, not Google's official logo.

### `Menu/`
The home screen: five buttons (Logs, Calendar, Explore, Profile, Messages).

### `Logs/`
The list of days you trained.
- Filter chips (ALL / BENCH / SQUAT / DEADLIFT) re-ask the server for just those days and go back to page 1.
- `+ new` opens `AddLog`. Each row's `open` goes to `ExerciseLogs` for that day and filter.
- Bottom bar: the calendar button on the left, the page number in the middle, and the `<` `>` arrows on the right
  (they only change page, and are greyed out at the first and last page).

### `ExerciseLogs/` (for example "Bench Press Logs")
Cards showing a date and each set as `275 x 3`. Params: `exercise`, `date`, `userId` (all optional).
The title becomes "<exercise> Logs". The `EDIT` button only appears on **your own** logs and opens `AddLog` in edit mode.
You get here from a Logs row, the Calendar, or by tapping a PR card on a profile.

### `AddLog/`
One form for adding and editing a log.
- Exercise: tap to open a list. Date: tap to open the Calendar in **pick mode**, tap a day and you come back
  with it filled in (everything you already typed is kept).
- Sets: weight, reps and `X` to remove a row. `+ add set` copies the previous set.
- Save checks every set has a weight above 0 and a whole number of reps. In edit mode there is also a Delete
  button that asks you to tap twice.

### `Calendar/`
A month grid starting on Sunday, with `<` `>` to change month.
- Red days have a log, a white border is today, and the selected day is brighter red.
- Browse mode: tapping a day lists that day's logs below (each with `open`) and shows `+ add log for this day`.
- Pick mode (from `AddLog`): tapping a day sends it straight back to the form.

### `Profile/`
A lifter's page: avatar overlapping the banner, name, sport, join date and the three PR cards.
- **Your own** profile shows `Messages`, `Edit profile`, `Settings` and `+ add log`, and a camera badge on the
  avatar (tapping the avatar opens `EditProfile` too).
- **Someone else's** shows `Follow` / `Unfollow` and `Message`.
- Tapping a PR card opens that person's logs for that lift.

### `EditProfile/`
Change how you appear. Reached from your own profile.
- `index.tsx` is the screen: the avatar with a camera badge, a `change photo` link, **Username**, **Sport**
  (a dropdown filled from the server's list) and **About** (60 characters at most), then `Save` and `cancel`.
  The form is filled once when the profile arrives, so refreshing in the background never wipes what you typed.
- **The photo changes immediately** when you pick or remove it, and shows "saving photo..." meanwhile. The text
  fields are applied by `Save`, which sends only the fields you changed. A taken username is shown under the
  username box.
- `PhotoSheet.tsx` is the menu that slides up: `Take photo`, `Choose from library`, `Remove photo` (only when you
  have one) and `cancel`. Tapping the dark area closes it.

### `Messages/`
Your inbox: avatar, name, last message, how long ago, and a red badge with the unread count. A search box
filters by name. `+ new` opens Explore on the USERS tab to start a chat.

### `Chat/`
One conversation. Their messages are light grey on the left, yours red on the right, with the time under each.
Messages load when you open it and again after you send. It does not update live.

### `Explore/`
Two tabs. **FEED** shows other lifters' recent logs with a `profile` button and next/prev pages.
**USERS** has a search box (it waits for you to stop typing before asking the server) and a list of lifters.

### `Settings/`
Choose **DATABASE** or **MOCK DATA** (switching signs you out and returns to Login), see and edit the API
address, and see whether the server answers. `Log out` is here too.

## Old leftovers (not used anywhere)
These came from before the rewrite and are safe to delete:
- `AppBackground/` (`index.tsx`, `styles.ts`)
- `CardComponent/` (`index.tsx`, `styles.ts`)
- `Menu/styles.ts`
