# Fitness App UI Specs (from figma_models PNGs)

## 1. Purpose
This document defines the UI/UX specification inferred from the design PNGs in this folder.
Use this as the implementation source when building React Native components and screens.

Product: a gym social app. Users have a profile, track workouts in Logs, filter logs by exercise
(for example bench only), see other lifters' logs, and message them.

Original screens (provided designs):
- login.png
- image.png (sign up)
- logs.png
- bench_logs.png
- profile.png

Proposed screens (generated mockups, same visual language):
- logs_filter.png (Logs with exercise filter chips, bench selected)
- add_log.png (add / edit a log)
- calendar.png (month calendar)
- messages.png (inbox, reached from own profile)
- chat.png (conversation with one user)
- explore.png (feed of other people's logs, user search)
- settings.png (data source toggle: database or mock)
- profile_own.png (own profile: Messages, Settings, add log)
- login_google.png (Login with the added Continue with Google option)
- signup_google.png (Sign up with the added Continue with Google option)
- login_google_error.png (Google sign-in refused because the email already has a password account)
- profile_own_edit.png (own profile with a camera badge and an Edit profile button)
- edit_profile.png (change photo, username, sport, about)
- change_photo.png (Take photo / Choose from library / Remove photo sheet)

## 2. Global Visual Language

### 2.1 Layout and framing
- Screen style is high-contrast, retro/pixel-inspired.
- Top banner area uses a solid red strip.
- Main background is dark charcoal.
- Most screens have centered title text near top of content area.
- Content sections are separated by black horizontal dividers.

### 2.2 Color tokens (inferred)
- Color.background.primary: #3B3B3B (dark charcoal)
- Color.background.header: #B73333 (muted deep red)
- Color.surface.light: #D9D9D9 (light gray cards/inputs/buttons)
- Color.text.primary: #FFFFFF
- Color.text.dark: #0B0B0B
- Color.text.accent.red: #C73535
- Color.text.accent.green: #23A32F
- Color.divider: #0A0A0A

Note: Exact hex values can be fine-tuned during implementation, but contrast and tone must remain consistent.

### 2.3 Typography
- Pixel/arcade style display font is used for headings and labels.
- White text for page titles on dark background.
- Red accent text for dates and profile values.
- Green accent text for PR numbers.
- Font sizing pattern:
  - Screen title: large
  - Section label/body: medium
  - Button labels and list labels: medium-small

### 2.4 Spacing and rhythm
- Vertical stacking with generous top spacing around titles.
- Inputs and buttons use rectangular geometry with minimal rounding.
- Repeated list rows/cards have consistent height and separators.
- Bottom nav controls are anchored low on screen on list pages.

## 3. Navigation Model

Screens:
1. Login
2. Sign Up
3. Menu (home hub after login)
4. Logs (date list with exercise filter)
5. Exercise Logs (cards, e.g. Bench Press Logs)
6. Add Log (also used for edit)
7. Calendar (browse and date-pick modes)
8. Profile (own or another user)
9. Messages (inbox)
10. Chat
11. Explore (feed + users)
12. Settings (data source)

Expected flows:
- Login -> Menu (on success)
- Login <-> Sign Up (secondary actions)
- Login -> Settings (small data source link, so mock mode can be chosen before logging in)
- Login and Sign Up -> Menu via Continue with Google (see 4.14). Email and password stay available.
- Menu -> Logs, Calendar, Explore, Profile, Messages
- Logs -> Exercise Logs (tap open, passes date and active filter)
- Logs -> Add Log (+ new), Logs -> Calendar (bottom-left calendar button)
- Logs arrows paginate only; they never navigate between screens
- Exercise Logs -> Add Log in edit mode (EDIT)
- Add Log -> Calendar in pick mode (tap date field) -> back to Add Log with chosen date
- Calendar -> Exercise Logs (open a day entry), Calendar -> Add Log (add log for this day)
- Own Profile -> Messages, Settings, Add Log; PR card -> Exercise Logs for that lift
- Other user's Profile -> Message button opens Chat, PR card opens that user's Exercise Logs
- Messages -> Chat (tap conversation), Messages -> user search (+ new)
- Explore -> other user's Profile

Every screen except Login and Menu has a back arrow at the left of the banner (the mockups for Logs,
Explore and Profile omit it, but it is needed because the stack has no native header).
## 4. Screen Specs

## 4.1 Login Screen (login.png)

### Structure
- Top red header strip.
- Title centered: Login.
- Form area with 2 fields:
  - Email
  - Password
- Secondary text action near right side: Sign up.
- Primary CTA button: Login.

### Behavior
- Email input validates basic format.
- Password input masked.
- Login button triggers authentication submit.
- Sign up action navigates to Sign Up screen.

### States
- Default
- Focused input
- Loading submit
- Validation error
- Auth failure

## 4.2 Sign Up Screen (image.png)

### Structure
- Same base layout as Login.
- Title centered: Sign up.
- Fields:
  - Email
  - Password
- Secondary text action: Already have account?
- Primary CTA button label shown as Login in design; implementation recommendation:
  - Keep visual placement but relabel to Sign up for semantic clarity, unless strict visual parity is required.

### Behavior
- Submit creates account.
- Secondary action navigates back to Login.

### States
- Default
- Focused input
- Loading submit
- Validation and server errors

## 4.3 Logs Screen (logs.png)

### Structure
- Top red header strip.
- Title centered: Logs.
- Top-right dark button: + new (opens Add Log). See logs_filter.png.
- Filter chip row under the title: ALL, BENCH, SQUAT, DEADLIFT (one selected at a time, selected chip is red).
  Default is ALL. The chips are fixed defaults (the three big lifts); other exercises are still
  available in Add Log.
- Small caption under chips: showing: <exercise> (or showing: all).
- Vertical list of dated entries (only dates that have at least one log matching the filter).
- Each row:
  - Left: date text in red (example: November 25 2026)
  - Right: light button labeled open
- Bottom row actions:
  - Left icon button: calendar option (opens date/calendar selection)
  - Right two arrow icon buttons: pagination controls (< previous page, > next page)

### Behavior
- Open button navigates to Exercise Logs for that date and the active filter.
- Choosing a chip filters the list server-side (query param exercise) and resets to page 1.
- Calendar icon opens the Calendar view (browse mode).
- Arrow icons paginate the logs list page-by-page (page size 6). Page indicator shown between
  the calendar button and the arrows, for example 1 / 3. Arrows are disabled at the ends.
- List should be scrollable when item count exceeds viewport.

### States
- Empty list
- Populated list
- Loading list
- Row press feedback

## 4.4 Date Exercise Logs Screen (bench_logs.png)

### Structure
- Top red header strip.
- Banner title: the selected date, for example "November 25 2026".
- Right-side dark `+ new` button.
- A separate light card for each exercise logged on that date.
- Per exercise card:
  - Exercise name at the top-left.
  - Dark `EDIT` button at the top-right.
  - Set rows underneath, for example `Set 1`, `275 x 3`.

### Behavior
- The title is the date, not an exercise name.
- Each card represents one exercise log, allowing multiple exercises such as Bench Press and Squat to appear on the same date.
- `+ new` opens Add Log with this date preselected.
- `EDIT` opens the selected exercise log in edit mode.
- Card list is scrollable.
- Set counts are variable and are not hardcoded.

### States
- Populated date with multiple exercises
- Empty state (no logs)
- Edit action in progress

## 4.5 Profile Screen (profile.png)

### Structure
- Top red header strip.
- Circular avatar centered near top overlap region.
- Username centered.
- Two action buttons: Follow and Message.
- Info rows separated by dark dividers:
  - User: Tracking workouts
  - Sport: Weightlifting
  - Join date: November 11 1998
- Bottom PR cards (3 columns):
  - Bench -> green numeric PR
  - Squat -> green numeric PR
  - Deadlift -> green numeric PR

### Behavior
- Follow toggles follow state.
- Message opens Chat with that user.
- Profile content supports dynamic user data.
- Own profile (profile_own.png) replaces Follow and Message with Messages and Settings, and adds
  a + add log button at the bottom.
- Tapping a PR card opens Exercise Logs for that user and lift.

### States
- Viewing own profile vs another user profile
- Followed/unfollowed
- Avatar load fallback

## 4.6 Menu View
- Banner, title Fitness App, vertical list of light buttons: Logs, Calendar, Explore, Profile, Messages.
- Reuses the existing Menu component, extended with the extra destinations.

## 4.7 Exercise Logs View (bench_logs.png)
- Route params: userId (default: me), exercise (optional), date (optional).
- When `date` is set, the title is the formatted date and the page shows each exercise as an individual card.
- Without `date`, the title is `<exercise> Logs` and cards can retain an exercise name or date context as applicable.
- Each exercise card contains its name, set rows, and EDIT for own logs.
- An own-log date view includes a right-side `+ new` button that opens Add Log with the date preset.

## 4.8 Add Log View (add_log.png)
- Back arrow in banner. Title: Add Log (Edit Log in edit mode).
- Fields: Exercise (dropdown of exercises), Date (tap opens Calendar in pick mode), Sets, notes (optional).
- Each set row: Set N, weight input, x, reps input, X button to remove the set.
- + add set appends a row (copies previous weight and reps). At least one set is required.
- Save validates (weight and reps are positive numbers), creates or updates, then goes back.
- Edit mode shows an extra delete action under Save.

## 4.9 Calendar View (calendar.png)
- Back arrow. Month header with < > to change month. Weekday row starts on Sunday.
- Day states: logged (red fill), selected (red fill, white border), today (white border), empty (outline).
- Tapping a day selects it and lists that day's logs below (exercise name + open button).
- + add log for this day opens Add Log with that date.
- Pick mode (opened from Add Log): tapping a day returns to Add Log with that date. The list and the
  add button are hidden.

## 4.10 Messages View (messages.png)
- Reached from own Profile and from Menu.
- Search field filters conversations by username.
- Row: avatar, username, last message preview, relative time, unread badge (red circle with count).
- + new (banner) opens Explore on the USERS tab to start a conversation.
- Tapping a row opens Chat.

## 4.11 Chat View (chat.png)
- Title is the other user's username. Their bubbles are light gray on the left, own bubbles red on the right.
- Time under each bubble. Input bar at the bottom with a send button.
- Opening a chat marks received messages as read. New messages are fetched on open and after sending
  (no websockets in v1).

## 4.12 Explore View (explore.png)
- Two tabs: FEED (recent logs from all other users, paginated) and USERS (search lifters by username).
- Feed card: avatar, username, date (red), exercise with top set, profile button.
- Users tab rows: avatar, username, sport, profile button.

## 4.13 Settings View (settings.png)
- Segmented control: DATABASE or MOCK DATA. See section 12.
- API URL field (read from EXPO_PUBLIC_API_URL, editable in DATABASE mode) and a connection status
  line (ok or unreachable) from GET /health.
- Log out button returns to Login.

## 4.14 Continue with Google (login_google.png, signup_google.png, login_google_error.png)
An addition to the Login and Sign Up views. Email and password sign-up and login are unchanged.

### Structure
- Below the main button: a thin line with the word or, then a white full-width button with a plain G tile
  and the label Continue with Google. The same button and label appear on both views.
- Errors use the same red form-error line as email/password errors.

### Behavior
- Tapping the button opens Google's own sign-in page. The app receives an ID token from Google and sends
  it to the backend, which verifies it. The app never sees a Google password.
- A Google account that has signed in before logs straight in.
- A new Google account creates a user: email from Google, username from the Google name (letters, numbers,
  underscores, up to 20, made unique with random digits if taken), avatar from the Google photo, no password.
- If a password account already uses that email, Google sign-in is refused with the message
  "this email already has a password account" and the person logs in with their password. Accounts are not
  merged automatically, because email addresses are not verified for password sign-ups and merging would
  let someone pre-register a victim's email and keep access.
- Google must report the email as verified, otherwise sign-in is refused.
- Google-only accounts have no password, so email/password login for them fails with the normal
  invalid email or password message.
- Only identity scopes are requested (openid, email, profile). The app cannot read the person's mail.

### States
- Default, waiting for Google (button shows loading), refused (error line), and not configured.
- Not configured: if no Google client id is set for the current platform, the button is still shown and
  tapping it shows "Google sign-in is not set up yet".
- Mock mode: the button signs in as the mock user without contacting Google.

## 4.15 Edit profile and profile photo (built)
Designs: profile_own_edit.png, edit_profile.png, change_photo.png.

### Behavior
- Own Profile: a camera badge on the avatar and an Edit profile button next to Messages and Settings. Tapping
  the avatar also opens Edit Profile. Other people's profiles are unchanged.
- Edit Profile view: tap the avatar or change photo to open the photo sheet; fields Username, Sport (dropdown
  of the supported sports) and About (1 to 60 characters); Save and cancel.
- **The photo applies immediately** when you pick or remove it (it does not wait for Save). Username, sport
  and about are applied by Save, and only the fields you changed are sent.
- Photo sheet: Take photo, Choose from library, Remove photo (only shown when a photo exists) and cancel.
  The chosen image is cropped to a centred square, shrunk to 400 px and saved as a JPEG before it is uploaded.
- Remove photo goes back to the grey silhouette, even for Google users (their Google photo is not re-fetched).
- Username rules match sign-up: letters, numbers, underscores, 2 to 24, unique; a taken name shows an error
  under the field.
- Supported sports: Weightlifting, Powerlifting, Bodybuilding, CrossFit, Running, Cycling, Swimming, Yoga, Other.

### API and storage
- GET /sports -> the list above.
- PATCH /users/me {username?, sport?, bioTag?} -> the updated profile. 400 for invalid values or nothing to
  change, 409 if the username is taken.
- PUT /users/me/avatar with the raw image as the request body (Content-Type image/jpeg, image/png or
  image/webp, at most 2 MB) -> the updated profile. The type is decided from the file's first bytes, never
  from its name or Content-Type: 415 for anything that is not a real jpeg, png or webp (this also rules
  out SVG), 413 over 2 MB. DELETE /users/me/avatar removes it.
- Files are stored outside the database, in a Docker volume locally (cloud storage when deployed), under a
  random 32-character name, and only the path is kept in users.avatar_url. Replacing or removing a picture
  deletes the old file.
- **Pictures are public by address** (GET /avatars/<name>, no login needed), so an image tag can load them. The
  random names cannot be guessed, each upload gets a new name so they are cached for a year, and nosniff is set.
  This was chosen over logged-in-only because a plain image tag cannot send a login header.
- Mock mode: choosing a photo is only remembered for the session; nothing is uploaded.

### Needs on real phones
- Camera and photo-library permission text is set in app.json through the expo-image-picker plugin.

## 5. Component Inventory

## 5.1 Core layout components
- AppScreenShell
  - Props: title, showTopBanner, children
- TopBanner
  - Props: height, color
- SectionDivider
  - Props: thickness

## 5.2 Form components
- PixelInputField
  - Props: label, value, onChangeText, secureTextEntry, keyboardType, error
- PrimaryActionButton
  - Props: label, onPress, loading, disabled
- SecondaryTextAction
  - Props: label, onPress

## 5.3 List and card components
- LogListRow
  - Props: dateLabel, onOpen
- LogSetRow
  - Props: setLabel, valueLabel
- WorkoutLogCard
  - Props: dateLabel, sets, onEdit

## 5.4 Profile components
- ProfileHeader
  - Props: avatarUri, username, onFollow, onMessage, isFollowing
- ProfileInfoRow
  - Props: label, value
- PRStatCard
  - Props: label, value

## 5.5 Navigation components
- BottomNavControls
  - Props: onCalendarPress, onPrevPress, onNextPress, pageLabel, prevDisabled, nextDisabled
  - Left is the calendar button, right arrows are pagination.

## 5.6 New components
- FilterChips
  - Props: options, selected, onSelect
- SetEditorRow
  - Props: index, weight, reps, onChange, onRemove
- CalendarGrid
  - Props: year, month, loggedDays, selectedDay, today, onSelectDay, onChangeMonth
- ConversationRow
  - Props: username, preview, timeLabel, unread, onPress
- ChatBubble
  - Props: body, timeLabel, mine
- FeedCard
  - Props: username, dateLabel, exerciseName, topSet, onOpenProfile
- SegmentedControl
  - Props: options, selected, onSelect
- Avatar
  - Props: uri, size (falls back to placeholder silhouette)
- GoogleButton
  - Props: onToken (receives the Google ID token), onError, busy. Lives in Components/Auth.

## 6. Data Contracts (UI-level)

## 6.1 Log date
- A date is a plain dateIso string (YYYY-MM-DD). The UI formats it for display (November 25 2026)
  with one shared formatDate() helper; the API never returns display strings.

## 6.2 Workout log detail item
- id: string
- dateIso: string
- exerciseName: string
- sets: Array<{ setNumber: number; weight: number; reps: number }>

## 6.3 Profile model
- userId: string
- username: string
- avatarUri: string | null
- bioTag: string
- sport: string
- joinDateIso: string (YYYY-MM-DD; the UI formats it as November 11 1998)
- prs: { bench: number; squat: number; deadlift: number }
- followersCount: number, followingCount: number, isFollowing: boolean, isMe: boolean

## 6.4 Log entry (one exercise on one date)
- id: string, userId: string, username: string
- dateIso: string (YYYY-MM-DD), exerciseName: string, notes: string | null
- sets: Array<{ setNumber: number; weight: number; reps: number }>

## 6.5 Conversation and message
- Conversation: { userId, username, avatarUri, lastMessage, lastAtIso, unread }
- Message: { id, fromMe, body, createdAtIso }

## 6.6 Paged result
- { items: T[], page: number, pageCount: number }

## 7. Interaction and Validation Rules
- All tappable controls must have press feedback.
- Minimum touch target should follow mobile accessibility guidance.
- Input errors should appear near fields without shifting layout abruptly.
- Lists should support pull-to-refresh where applicable.

## 8. Responsiveness and Device Notes
- Preserve vertical flow on narrow widths.
- Avoid horizontal scrolling.
- Keep title and primary controls visible on common phone heights.
- For web preview, maintain centered content with max width constraint if needed.

## 9. Implementation Priority
1. Build design tokens and AppScreenShell.
2. Implement Login and Sign Up screens with shared form components.
3. Implement Logs list screen and row component.
4. Implement Bench Press Logs detail with editable card actions.
5. Implement Profile screen and PR cards.
6. Wire navigation and basic mock data.

## 10. Decisions (previously open questions)
- Sign Up primary button reads Sign up.
- Bottom-left of Logs is a calendar glyph, right controls are triangle arrows (pagination).
- Logs list rows are dates only; the active filter decides which dates appear.
- EDIT opens the Add Log view in edit mode (separate screen, not inline).
- No realtime messaging in v1; chats refresh on open and after sending.
- Weights are stored as numbers in a single unit (lb). Unit setting is out of scope.

## 11. View Tasks

This section splits implementation into one task per view.

### Task 1: Login View
- Build screen layout to match login.png (header strip, centered title, two inputs, Sign up secondary action, Login button).
- Hook submit handler for email/password login.
- Add inline field validation and submit/loading states.
- Navigate to Menu on successful login.
- Small data source link at the bottom (opens Settings).

Acceptance criteria:
- Visual structure matches design hierarchy.
- Email and password required, password masked.
- Sign up action routes to Sign Up view.

### Task 2: Sign Up View
- Build screen layout to match image.png.
- Add account creation form handling using email/password.
- Add secondary action (Already have account?) to return to Login.
- Primary button label is Sign up (see Decisions).

Acceptance criteria:
- Sign up submission path works and reports errors.
- Back-to-login action works.
- Layout and spacing mirror Login view style.

### Task 3: Logs View
- Build dated logs list with right-side open action per row (see logs_filter.png).
- Implement filter chips (ALL, BENCH, SQUAT, DEADLIFT) that filter the list.
- Implement + new button (opens Add Log).
- Implement bottom-left control as calendar option.
- Implement bottom-right controls as pagination arrows (< and >) with a page indicator.
- Wire open action to Exercise Logs with the date and active filter.

Acceptance criteria:
- Selecting BENCH shows only dates that have bench logs; page resets to 1.
- Calendar control opens the Calendar view.
- Arrows change current page of logs data and are disabled at the ends.
- Row open button routes to Exercise Logs.

### Task 4: Exercise Logs View (Bench Press Logs)
- Build repeating workout cards from bench_logs.png.
- Render date (red), EDIT action (own logs only), and set rows per card.
- Wire EDIT action to Add Log in edit mode.
- Support variable set counts from data.

Acceptance criteria:
- Card layout and row alignment match design.
- Edit action is interactive.
- Data model supports any number of sets.

### Task 5: Profile View
- Build profile header with avatar, username, Follow and Message buttons (own profile: Messages and Settings).
- Build profile info rows (User, Sport, Join date) with dividers.
- Build PR cards (Bench, Squat, Deadlift) with green values; tapping opens Exercise Logs.
- Support dynamic profile data and follow state.

Acceptance criteria:
- Profile view matches visual hierarchy from profile.png.
- Follow/Message controls are wired to handlers.
- PR stats render from provided data model.

### Task 6: Shared Components and Tokens
- Extract reusable primitives from all views (AppScreenShell, inputs, buttons, list rows, cards).
- Implement shared color and typography tokens.
- Ensure consistent spacing, divider treatment, and touch feedback.

Acceptance criteria:
- Reused primitives are consumed by all screen views.
- No duplicated styling logic for repeated patterns.

### Task 7: Add Log View
- Build form from add_log.png: exercise dropdown, date (opens Calendar in pick mode), set rows, + add set, notes, Save.
- Support edit mode (prefilled, delete action).

Acceptance criteria:
- Cannot save with zero sets or non-positive weight/reps; errors shown inline.
- Saved log appears in Logs, Calendar, and Exercise Logs without restarting the app.

### Task 8: Calendar View
- Build month grid from calendar.png with logged-day highlighting, month navigation, selected day list.
- Support browse and pick modes.

Acceptance criteria:
- Days with logs are red. Changing month refetches logs for that month.
- Pick mode returns the chosen date to Add Log.

### Task 9: Messages and Chat Views
- Build inbox from messages.png and conversation from chat.png.
- Own Profile and Menu link to Messages; other users' Profile Message button opens Chat.

Acceptance criteria:
- Sending a message shows it immediately and persists (DB mode) or persists in memory (mock mode).
- Unread badges clear after opening a chat.

### Task 10: Explore View
- Build FEED and USERS tabs from explore.png.

Acceptance criteria:
- Feed shows other users' logs only. Profile button opens that user's Profile.

### Task 11: Settings View and Data Source Toggle
- Build settings.png and the data source context described in section 12.

Acceptance criteria:
- Switching to MOCK DATA makes every view show sample data with no network calls.
- Switching back to DATABASE refetches from the API.

### Task 12: Backend API and Schema
- Implement the schema and endpoints in section 13, with seed data and tests.

Acceptance criteria:
- All endpoints except /health and /auth/* require a valid token.
- docker compose up --build creates the schema automatically.

### Task 13: Continue with Google
- Add the option from login_google.png and signup_google.png to the Login and Sign Up views (section 4.14),
  keeping email and password sign-up and login as they are.
- Add POST /auth/google, the google_sub column and a nullable password_hash, verified server-side with Google's library.
- Add googleLogin to the Api interface, the HTTP client and the mock.

Acceptance criteria:
- A new Google user is created and logged in; a returning one logs in to the same account.
- A password account with the same email is not touched and gets the 409 message.
- Invalid, unverified or wrong-audience tokens never log anyone in.
- Without a client id configured the app and API still work, and the button explains it is not set up.

## 12. Data Source: Database vs Mock

Every value shown in the UI comes from the database through the API by default. The app must also
be able to show mock values instead, with no backend running.

- Two modes: db (default) and mock.
- Initial mode comes from EXPO_PUBLIC_DATA_SOURCE (db or mock). It can be switched at runtime from
  Settings (settings.png) and from the data source link on the Login view.
- Views never read mock data or call fetch directly. They use one Api interface from a data source
  context. There are two implementations: an HTTP client (db) and an in-memory mock (mock).
- Mock mode: no network calls, no real login (any email and password is accepted and signs in as the
  mock user Labib; Continue with Google does the same), and the dataset below is used.
- Mock writes (add, edit, delete log, follow, send message) are kept in memory for the session and
  are lost on reload. Mock mode never writes to the database.
- Switching mode signs the user out and returns to Login, so session data from one mode never leaks
  into the other. Views refetch on mount.
- Both implementations return the same shapes (section 6), so views behave identically.
- Mock dataset: user Labib (bench 315, squat 405, deadlift 495), lifters Jake, Maria, Sam, Dre, Chloe,
  about 20 logs across November 2026 for Labib covering bench, squat and deadlift, feed entries from
  the other lifters, 5 conversations with 2 unread.

## 13. Backend: Schema and API

### 13.1 Tables
- users: id, email (unique), username (unique), password_hash (null for Google-only accounts), google_sub
  (unique, Google's permanent user id, null for password accounts), avatar_url, sport, bio_tag, created_at
- exercises: id, name (unique). Seeded: Bench Press, Squat, Deadlift, Overhead Press, Barbell Row
- workouts: id, user_id, performed_on (date). Unique on (user_id, performed_on)
- workout_exercises: id, workout_id, exercise_id, notes
- workout_sets: id, workout_exercise_id, set_number, weight, reps
- follows: follower_id, followee_id (primary key on both)
- messages: id, sender_id, recipient_id, body, created_at, read_at

A log entry (section 6.4) is one workout_exercises row joined with its workout date and sets.

### 13.2 Endpoints (JSON; Authorization: Bearer <token> except where noted)
- GET /health (no auth)
- POST /auth/signup {email, password, username}, POST /auth/login {email, password} (no auth) -> {token, user}
- POST /auth/google {idToken} (no auth) -> {token, user}; 201 when an account was created, 200 for an existing
  Google account. 400 missing token, 401 invalid or unverified, 409 email already has a password account,
  503 when GOOGLE_CLIENT_ID is not set.
- GET /exercises -> string[]
- GET /logs?userId&exercise&date&from&to -> LogEntry[] (userId defaults to the caller)
- GET /logs/dates?userId&exercise&page&pageSize -> Paged<dateIso>, newest first
- POST /logs {exercise, date, notes, sets}, PUT /logs/:id, DELETE /logs/:id (owner only)
- GET /feed?page -> Paged<LogEntry> from other users, newest first
- GET /users?q -> user summaries; GET /users/:id (or me) -> Profile (includes PRs: best weight per lift)
- POST /users/:id/follow -> {isFollowing} (toggles)
- GET /conversations, GET /messages/:userId (marks received as read), POST /messages/:userId {body}

### 13.3 Configuration
- DATABASE_URL (already provided by docker-compose), AUTH_SECRET (dev default in compose),
  GOOGLE_CLIENT_ID (comma separated list of the Google OAuth client ids the backend accepts; empty disables
  Google sign-in),
  CORS allows the Expo web origin so the browser can call the API.
- Schema is created on server start (idempotent) and seeded with the mock dataset's lifters in
  development so DB mode is not empty.
