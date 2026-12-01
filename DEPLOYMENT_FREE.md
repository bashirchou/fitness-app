# Free or $5/Month Deployment Guide

This guide targets a live portfolio demo: a Vite website, a Node/Express backend, PostgreSQL, and durable profile pictures. It keeps spending near $0–$5/month at low portfolio traffic.

The existing `DEPLOYMENT.md` remains available for a managed GCP production deployment.

## Recommended free-stack architecture

```text
Browser
  |
  +--> Cloudflare Pages: React + TypeScript + Vite web app
  |
  +--> Render free web service: Node/Express backend
             |
             +--> Neon free PostgreSQL
             +--> Cloudinary free image storage for avatars
```

Use GitHub Actions for tests and builds. This stack can normally stay under $5/month, but provider free tiers can change and some services sleep or restrict usage.

## 1. Costs and limitations

| Service | Purpose | Expected portfolio cost | Main limitation |
|---|---|---:|---|
| Neon | PostgreSQL | Free tier | Usage/compute limits; database may pause |
| Cloudflare Pages | Vite web app | Free | Build and usage limits |
| Render | Express backend | Free tier or $7+ | Free service may sleep; cold starts |
| Cloudinary | Avatar storage | Free tier | Storage/transfer limits |
| GitHub Actions | Tests and builds | Free for normal public-repo usage | Private-repo minute limits |
| Cloudflare DNS | Optional custom domain | Free | Domain registration is usually still required |

At low traffic, choose a managed free database instead of hosting PostgreSQL on the backend server.

## 2. Prerequisites

- GitHub repository
- Neon account
- Cloudflare account
- Render account
- Cloudinary account, if avatar uploads must remain persistent
- Optional domain name

Before deployment:

```bash
cd backend
npm test

cd ../webapp
npm run lint
npm run build

cd ..
docker compose config >/dev/null
```

Do not commit `.env`, passwords, or API secrets.

## 3. Create a free PostgreSQL database

Create a project and database in Neon.

Copy the PostgreSQL connection string. It should look similar to:

```text
postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
```

Store it as `DATABASE_URL` in the backend hosting service.

The backend accepts `DATABASE_URL` and initializes the schema on startup. It will not need Docker Compose while deployed.

Keep `SEED_DEMO=false` for the deployed database.

## 4. Deploy the Express backend to Render

Push the repository to GitHub.

In Render:

1. Select **New** → **Web Service**.
2. Connect the GitHub repository.
3. Set the root directory to `backend`.
4. Set the runtime to **Docker**.
5. Select the backend Dockerfile.
6. Add the environment variables below.

Required environment variables:

```text
DATABASE_URL=your-neon-postgresql-url
AUTH_SECRET=your-long-random-secret
NODE_ENV=production
PORT=8080
SEED_DEMO=false
UPLOAD_DIR=/tmp/fitness-uploads
CORS_ORIGIN=https://YOUR_SITE.pages.dev
GOOGLE_CLIENT_ID=optional-google-client-id
```

Generate `AUTH_SECRET` locally:

```bash
openssl rand -hex 32
```

Set the service health check path:

```text
/health
```

After deployment, test:

```text
https://YOUR-SERVICE.onrender.com/health
```

Free Render web services may sleep after inactivity. The first request after sleep can take several seconds.

## 5. Deploy the Vite web app to Cloudflare Pages

Cloudflare Pages serves static files and handles HTTPS and custom domains.

In Cloudflare Pages:

1. Create a project from the GitHub repository.
2. Set the framework preset to **Vite**.
3. Set the root directory to `webapp`.
4. Set the build command to:

```text
npm run build
```

5. Set the build output directory:

```text
dist
```

6. Add this build environment variable:

```text
VITE_API_URL=https://YOUR-SERVICE.onrender.com
```

The API URL is compiled into the Vite bundle. Rebuild and redeploy whenever the backend URL changes.

Cloudflare Pages usually provides a domain like:

```text
https://YOUR-PROJECT.pages.dev
```

Nested routes are handled by Nginx locally, but Cloudflare Pages also needs SPA routing. Add `webapp/public/_redirects` with:

```text
/* /index.html 200
```

This ensures refreshed URLs such as `/profile/123` and `/messages` load correctly.

## 6. Configure CORS

Set the backend `CORS_ORIGIN` to the deployed Pages domain:

```text
CORS_ORIGIN=https://YOUR-PROJECT.pages.dev
```

Redeploy the backend after changing CORS settings.

The backend currently sends one allowed origin. If you use a custom domain, preview deployments, and a `.pages.dev` domain, add every required origin through a backend allowlist or update CORS middleware.

## 7. Persistent avatar storage

Do not rely on `UPLOAD_DIR=/tmp/fitness-uploads` for production. The backend container filesystem is not guaranteed to remain between deployments or restarts.

The lowest-cost portfolio solution is to replace local avatar storage with Cloudinary or Cloudflare R2.

### Cloudinary option

Cloudinary offers an image-management free tier. Before deploying it:

1. Create a Cloudinary account.
2. Configure signed or server-managed upload credentials.
3. Store secrets on the backend host.
4. Update `backend/src/avatars.js` to upload and delete objects remotely.
5. Store the returned public Cloudinary URL in `users.avatar_url`.
6. Remove or stop using `UPLOAD_DIR`.

Keep Cloudinary API secrets out of Vite. Browser code must never contain a backend API secret.

### Cloudflare R2 option

R2 can also be used for durable storage. It normally requires backend SDK integration and additional setup. The backend can continue serving public avatar URLs or proxying them through an authenticated route.

Until avatar storage is changed, deploy without promising profile photo persistence. Photos may disappear after a backend restart or deploy.

## 8. Custom domain

You can register a domain separately or use the free provider subdomains first.

Recommended layout:

```text
fitness.example.com       Cloudflare Pages
api.example.com           Render custom domain
```

Cloudflare can manage DNS and HTTPS for both services. Render also provides HTTPS for a mapped custom domain.

To use `api.example.com`, add the Render custom-domain value, follow its DNS instructions, and update:

```text
VITE_API_URL=https://api.example.com
CORS_ORIGIN=https://fitness.example.com
```

Rebuild the Vite app after changing `VITE_API_URL`.

## 9. Google sign-in

The backend route exists, but the web app does not yet have Google sign-in implemented.

To enable web sign-in later:

1. Create a Google OAuth Web application client.
2. Add the Pages origin and custom domain as authorized JavaScript origins.
3. Set `GOOGLE_CLIENT_ID` on the backend.
4. Add the same public client ID to the Vite app.
5. Implement the Google identity button in `AuthPage.tsx`.

Never put a Google OAuth client secret in Vite or another browser bundle.

## 10. Alternative no-credit-card or low-cost hosts

### Cloudflare Pages + Fly.io

- Vite frontend on Cloudflare Pages
- Backend on Fly.io
- Neon PostgreSQL
- Cloudinary avatars

Fly.io may offer a small machine allowance, but limits and billing conditions can change. A $5 spending cap is not guaranteed if machines or traffic grow.

### Cloudflare Pages + Google Cloud Run

- Vite frontend on Cloudflare Pages
- Backend on Cloud Run
- Neon PostgreSQL
- Cloud Storage or Cloudinary avatars

Cloud Run can remain free for small usage, but GCP generally requires a billing account. Check the current pricing and free-tier limits before choosing this option.

### Render + Render PostgreSQL

This is simpler because the database and backend are on the same provider. Free database availability, duration, and storage limits vary, so verify the current offer before creating a database.

Do not confuse free static hosting or free database compute with unlimited production capacity.

## 11. GitHub Actions

Keep CI checks for both applications:

```yaml
# .github/workflows/ci.yml
# Run backend tests, web lint, and web build
```

A provider deployment can be triggered after CI succeeds:

- Cloudflare Pages deploys from GitHub directly.
- Render deploys from GitHub directly.
- GitHub Actions can run smoke tests against the final URLs.

Because deployment secrets are powerful, use environment protection rules for production and never log secret values.

## 12. Smoke-test checklist

Test these URLs and flows:

```text
GET  https://YOUR-SERVICE.onrender.com/health
GET  https://YOUR-PROJECT.pages.dev/
POST https://YOUR-SERVICE.onrender.com/auth/login
```

Verify:

- Login and sign-up
- Logs and exercise filters
- Add and edit workout logs
- Profile loading
- Explore feed and user search
- Messages and chat
- Logout
- Browser refresh on nested routes
- CORS has no browser errors
- Database data survives backend restart
- The demo mode is disabled

## 13. Data and cost limits

Set and monitor:

- Neon database storage and compute limits
- Render service inactivity and cold starts
- Cloudflare Pages build minutes and bandwidth
- Cloudinary storage and monthly delivery
- Backend logs and error volume
- GitHub Actions usage

If costs approach $5/month:

1. Remove unused preview deployments.
2. Reduce or remove logged demo data.
3. Pause expensive services first.
4. Add caching for public reads.
5. Move to a paid provider only for guaranteed uptime.

## 14. When this setup is not sufficient

Move to `DEPLOYMENT.md` if you need:

- Always-on database uptime
- Predictable response times
- Automatic backups
- Durable Cloud Run/GCP storage
- Managed TLS and custom domains
- A production disaster-recovery plan
- Production-scale traffic or uptime targets

A free portfolio deployment proves that you can ship and host a full-stack app. A managed deployment demonstrates stronger production operations, at a higher monthly cost.
