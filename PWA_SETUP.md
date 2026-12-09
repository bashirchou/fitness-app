# PWA Implementation Summary

This document explains the PWA changes made to the Fitness App web application.

## What Was Added

The web app is now installable as a Progressive Web App (PWA). It includes app metadata, an install icon, and a generated service worker for offline asset caching.

## PWA Package

Added `vite-plugin-pwa` as a development dependency:

```bash
npm install -D vite-plugin-pwa
```

The package generates the web app manifest and service worker during the Vite production build.

## Vite Configuration

Updated `webapp/vite.config.ts` to use `VitePWA`.

The configuration includes:

- Automatic service worker updates
- A web app manifest
- The app name and short name
- The app description
- Theme and background colors
- Standalone display mode
- Portrait orientation
- 192px and 512px PNG icons
- Pre-caching for application assets
- Offline navigation fallback to `index.html`
- Network-first caching for API requests

The API cache:

- Attempts to use the network first
- Falls back to cached API responses when offline or the network is slow
- Uses a five-second network timeout
- Keeps up to 50 cached responses
- Retains cached API responses for up to 24 hours

## Web App Manifest

The build generated:

```text
webapp/dist/manifest.webmanifest
```

The manifest describes the app as:

- Name: `Fitness App`
- Short name: `Fitness`
- Display: `standalone`
- Start URL: `/`
- Theme color: `#982929`
- Background color: `#3b3b3b`

Standalone display makes the installed app open without normal browser navigation UI where supported.

## HTML Metadata

Updated `webapp/index.html` with:

- Mobile viewport configuration
- Theme color metadata
- Apple mobile web app metadata
- Apple app title
- Apple touch icon
- App description

The iOS settings allow Safari users to add the app to their home screen and give it standalone-like behavior.

## Service Worker Registration

Updated `webapp/src/main.tsx` to register the PWA service worker:

```ts
registerSW({ immediate: true })
```

The service worker is:

```text
webapp/dist/sw.js
```

It is registered automatically when the app starts and can update itself when a newer build is deployed.

## TypeScript Support

Added:

```text
webapp/src/vite-env.d.ts
```

This declaration file references `vite-plugin-pwa/client`, allowing TypeScript to recognize the virtual PWA registration module:

```ts
virtual:pwa-register
```

## PWA Icons

Created the following PNG icons from `webapp/public/fitness-icon.svg`:

- `webapp/public/icon-192.png` — 192×192
- `webapp/public/icon-512.png` — 512×512
- `webapp/public/apple-touch-icon.png` — 180×180

The SVG icon remains available at:

```text
webapp/public/fitness-icon.svg
```

## Generated Build Files

A production build generates:

```text
webapp/dist/manifest.webmanifest
webapp/dist/sw.js
webapp/dist/workbox-*.js
webapp/dist/icon-192.png
webapp/dist/icon-512.png
webapp/dist/apple-touch-icon.png
```

The build pre-caches 19 application entries and the application assets.

## Offline Behavior

The PWA precaches the built HTML, JavaScript, CSS, images, and fonts. It also provides an SPA fallback for application routes, so routes such as `/profile`, `/logs`, and `/messages` can continue to work after they have been loaded.

API requests use a network-first strategy:

1. The app requests live data from the backend.
2. If the network responds, it uses and caches the response.
3. If the network is unavailable or times out, it attempts to use a cached response.

This improves offline resilience but does not make write operations or the entire backend database available offline. Mutations still require a connection to the API server.

## Build Validation

The PWA build was validated with:

```bash
cd webapp
npm run build
```

The build completed successfully and generated:

- `manifest.webmanifest`
- `sw.js`
- the Workbox runtime
- the required PWA icons

A local PWA preview can be started with:

```bash
cd webapp
npm run preview -- --host 0.0.0.0
```

It is available locally at:

```text
http://localhost:4173/
```

## Installing the PWA

PWA installation behavior depends on the browser and platform:

- Chrome or Edge on desktop: use the install icon in the address bar or browser menu.
- Chrome on Android: use **Install app** or **Add to Home screen**.
- Safari on iPhone or iPad: use **Share** → **Add to Home Screen**.

The app must be served over HTTPS for full PWA and service worker support. `localhost` is allowed for local development and testing.
