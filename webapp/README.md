# Fitness App Web

A separate React 19 + TypeScript + Vite web frontend for the Fitness App.

## Stack

- React + TypeScript
- Vite
- Tailwind CSS
- Lucide icons
- React Router

The UI uses the existing Fitness App visual language: Jersey 10 typography, charcoal background, muted red banner and rectangular controls.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

For the shared database backend:

```bash
VITE_API_URL=http://localhost:8080 npm run dev
```

Or run the whole stack:

```bash
docker compose up --build
```

The web app is available at http://localhost:5173.

## Environment variables

- `VITE_API_URL`: backend base URL, default `http://localhost:8080`
- `VITE_DATA_SOURCE`: `db` or `mock` (database is the default)

## Docker

`Dockerfile` builds the Vite application and serves it with nginx on port 5173. Docker Compose includes the web app alongside PostgreSQL, the existing API and the Expo app.
