# Mobile app

The screens people see. It is built with **React Native + Expo**, which means one codebase can run on a
phone or in a web browser. In this repo Docker runs it as a website on http://localhost:19006.

## Folder map
| Path | What is in it |
|---|---|
| `App.js` | The entry point: fonts, data source, and the list of screens |
| `theme.ts` | Colours, font name and sizes shared by every screen |
| `Components/` | One folder per screen, plus shared pieces. See [Components/README.md](Components/README.md) |
| `Components/ui/` | Reusable buttons, inputs and layout. See [Components/ui/README.md](Components/ui/README.md) |
| `data/` | Where screens get their data from (database or mock). See [data/README.md](data/README.md) |
| `assets/fonts/` | The pixel-style `Jersey10-Regular.ttf` font |

## The files in this folder

### `App.js`
Where the app starts. In order:
1. Loads the `Jersey10` font. Until it is ready the app renders nothing (so you never see a flash of the wrong font).
2. Wraps everything in `DataSourceProvider`, which decides whether screens use the database or mock data.
3. Sets a dark navigation theme that matches our colours.
4. Registers all 12 screens in one stack. A stack is like a pile of cards: opening a screen puts a card on
   top, the back arrow removes it. The first screen is `Login`.

Screens: Login, SignUp, Menu, Logs, ExerciseLogs, AddLog, Calendar, Profile, Messages, Chat, Explore, Settings.

### `theme.ts`
The one place for design values: the colours (dark grey background, red banner, light grey buttons, green
for PRs), the font name `Jersey10`, the maximum content width on a big screen (560) and the red banner height (110).
Change a colour here and it changes everywhere.

### `app.json`
Expo's settings: app name, slug, version, portrait orientation, the `expo-font` and `expo-asset` plugins, and
the `expo-image-picker` plugin, which holds the camera and photo-library permission messages phones show.

### `babel.config.js`
Tells the build tool to use Expo's standard JavaScript settings. You normally never touch it.

### `tsconfig.json`
TypeScript settings. It just extends Expo's defaults. TypeScript catches mistakes (like passing text where a
number is expected) before you run the app. Check it with `npx tsc --noEmit`.

### `package.json`
Scripts and libraries. `npm start` starts Expo, `npm run web` starts it as a website. Main libraries:
`expo`, `react-native`, `react-native-web` (lets phone components run in a browser), `@react-navigation/*`
(moving between screens) and `expo-auth-session`, `expo-web-browser`, `expo-crypto` (Google sign-in), and `expo-image-picker`,
`expo-image-manipulator` (choosing and shrinking profile photos).

### `Dockerfile`
Builds the web version: Node 22, `npm install`, copy the code, run `npm run web` on port 19006.

### `.dockerignore`
Stops Docker copying your local `node_modules`, `dist` and `.expo` into the image.

### `Menu/index.tsx` (old leftover, not used)
A stray file from before the rewrite. It imports files that no longer exist, so `tsc` reports errors for it.
Nothing uses it. It is safe to delete.

## Settings you can change
| Name | Meaning |
|---|---|
| `EXPO_PUBLIC_DATA_SOURCE` | `db` (default) or `mock`: which data the app starts with |
| `EXPO_PUBLIC_API_URL` | Backend address, default `http://localhost:8080` |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID` | Google web client id for "Continue with Google" (compose passes `GOOGLE_CLIENT_ID`) |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | The same for real iOS and Android builds (needs a development build, not Expo Go) |

These start with `EXPO_PUBLIC_` because Expo copies only such variables into the app. They are public
values, so never put a secret in one.
