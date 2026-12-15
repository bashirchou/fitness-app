# Android Mobile Deployment Guide

This guide explains how to build and install the Fitness App on Android without publishing it to Google Play.

## What was configured

- Expo app name: `Fitness App`
- Android package: `com.fitnessapp.mobile`
- EAS project: `@bibkun/fitness-app`
- EAS project ID: `ffee82be-07f0-4857-afb8-99131edabd0d`
- Mobile backend URL: `https://fitness-app-e14w.onrender.com`
- Preview build profile: generates an installable `.apk`
- Production profile: generates an Android App Bundle (`.aab`) for Google Play, not direct phone installation
- Android signing keystore: created by EAS and stored in the Expo project

The mobile app uses `EXPO_PUBLIC_API_URL`, not `VITE_API_URL`. `VITE_API_URL` is only for the Vite web app.

## Current configuration files

### `mobile/app.json`

The Android package and linked EAS project are configured:

```json
"android": {
  "package": "com.fitnessapp.mobile"
}
```

and:

```json
"extra": {
  "eas": {
    "projectId": "ffee82be-07f0-4857-afb8-99131edabd0d"
  }
}
```

### `mobile/eas.json`

The preview build produces an APK and uses the public Render backend:

```json
{
  "build": {
    "preview": {
      "env": {
        "EXPO_PUBLIC_API_URL": "https://fitness-app-e14w.onrender.com"
      },
      "android": {
        "buildType": "apk"
      }
    }
  }
}
```

## Build an APK again

Run these commands from the repository root:

```bash
cd /Users/labibbashir-choudhury/Desktop/fitness-app/mobile
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

Do not use `--profile production` if you want an APK that can be installed directly. The production profile creates an App Bundle for Google Play.

The build currently in progress at the time this guide was written was:

<https://expo.dev/accounts/bibkun/projects/fitness-app/builds/38ed18dd-13b5-42e2-81c8-ad05ec333a6a>

That URL may become outdated after later builds. To find all builds:

1. Open <https://expo.dev>.
2. Sign in as `bibkun`.
3. Open **fitness-app**.
4. Open **Builds**.

## Download and install the APK

After the EAS build finishes:

1. Open the build page from the terminal or Expo Builds page.
2. Download the APK, or scan the displayed QR code with the Android phone.
3. If Chrome blocks the download, use **Download anyway**.
4. Open the downloaded APK. It is usually under **Downloads**.
5. Android may show **For your safety, your phone is not allowed to install unknown apps**.
6. Choose **Settings** and allow **Install unknown apps** for Chrome or the app you used to download it.
7. Return and choose **Install**.
8. Choose **Open**.

You do not need to publish the app to Google Play.

## Updating the installed app

When you change app code and want an update on the phone:

```bash
cd /Users/labibbashir-choudhury/Desktop/fitness-app/mobile
npx eas-cli build --platform android --profile preview
```

Download the new APK and install it. EAS will reuse the Android signing key, so the update should replace the previous installation instead of creating a separate app, provided the package remains `com.fitnessapp.mobile`.

## Backend behavior

The APK is configured to call:

`https://fitness-app-e14w.onrender.com`

The backend URL is baked into the APK during its build. Changing the URL in `eas.json` or Render requires another APK build.

The phone must have internet access. Render's free service may sleep when unused, so the first request after inactivity can take longer.

Do not change the mobile URL to `http://localhost:8080`:

- `localhost` on a phone means the phone itself.
- It does not mean the computer running Docker or the backend.

Do not put `VITE_API_URL` into the mobile app. `VITE_API_URL` belongs to the web app only.

## Local development on Expo

For development while your computer and phone are on the same Wi-Fi:

```bash
cd /Users/labibbashir-choudhury/Desktop/fitness-app/mobile
npx expo start
```

Scan the QR code with Expo Go. For the public Render backend:

```bash
EXPO_PUBLIC_API_URL=https://fitness-app-e14w.onrender.com npx expo start
```

Expo Go is for development only. It is not needed for the standalone APK after installation.

## Troubleshooting

### Login says the API cannot be reached

Check:

1. The backend URL is exactly `https://fitness-app-e14w.onrender.com`.
2. The APK was built using the preview profile after `eas.json` was configured.
3. The phone has internet access.
4. Render is awake; wait and retry the request.

### Android blocks installation

Enable **Install unknown apps** for the browser or file manager used to open the APK. The setting is normally under:

**Settings → Apps → Special app access → Install unknown apps**

Depending on Android version, it may appear under:

**Settings → Security & privacy → Install unknown apps**

### Build says it is not logged in

```bash
cd /Users/labibbashir-choudhury/Desktop/fitness-app/mobile
npx eas-cli logout
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

Sign in as `bibkun` and approve the Expo authorization in the browser.

### Build says the project is not configured

Verify `mobile/app.json` contains:

```json
"extra": {
  "eas": {
    "projectId": "ffee82be-07f0-4857-afb8-99131edabd0d"
  }
}
```

Then rerun:

```bash
npx eas-cli build --platform android --profile preview
```

### The app was installed but API calls fail

The most likely issue is the backend URL or Render availability. The Render URL is independent of `VITE_API_URL`; it must be supplied to the mobile build through `EXPO_PUBLIC_API_URL` in `mobile/eas.json`.

### Changes do not appear after installing

An APK does not update automatically. Build a new APK and reinstall it. If needed, uninstall the old app first, but this may remove app-local data.
