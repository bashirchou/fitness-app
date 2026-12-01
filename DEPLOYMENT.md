# Deploying Fitness App

This guide covers a production deployment of the database, backend API, Vite web app, and Expo web app. It uses Google Cloud Platform (GCP), Cloud Run, Cloud SQL, and Artifact Registry.

Docker Compose remains for local development only.

## 1. Architecture

```text
Users
  |
  +--> fitness.example.com ----> Cloud Run: webapp (Nginx + Vite)
  |
  +--> api.example.com ------- > Cloud Run: backend (Node + Express)
                                  |
                                  +--> Cloud SQL for PostgreSQL
                                  +--> temporary/local uploads

Local or separate Expo web deployment
  +--> same api.example.com backend
```

Recommended deployed services:

- PostgreSQL: Cloud SQL
- API: Cloud Run
- Web frontend: Cloud Run or Firebase Hosting
- Mobile web frontend: Cloud Run or Firebase Hosting
- Container registry: Artifact Registry
- Domain: Cloud DNS or your existing DNS provider

## 2. Prerequisites

Install:

- Git
- Docker Desktop
- Google Cloud CLI: `gcloud`
- A GCP billing account
- A domain or subdomain for the web app and API
- An optional Google OAuth web client ID

Authenticate and select a project:

```bash
gcloud auth login
gcloud projects create YOUR_PROJECT_ID --name="Fitness App"
gcloud config set project YOUR_PROJECT_ID
gcloud billing projects link YOUR_PROJECT_ID --billing-account=YOUR_BILLING_ACCOUNT_ID
```

Enable required APIs:

```bash
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  sql-component.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com
```

## 3. Choose values

Use one consistent set of values:

```text
GCP_PROJECT=YOUR_PROJECT_ID
REGION=us-central1
INSTANCE=fitness-postgres
DATABASE=fitness
DATABASE_USER=fitness
WEB_DOMAIN=fitness.example.com
API_DOMAIN=api.example.com
```

Example shell variables:

```bash
export GCP_PROJECT="YOUR_PROJECT_ID"
export REGION="us-central1"
export INSTANCE="fitness-postgres"
export DATABASE="fitness"
export DATABASE_USER="fitness"
export WEB_DOMAIN="fitness.example.com"
export API_DOMAIN="api.example.com"

gcloud config set project "$GCP_PROJECT"
gcloud config set run/region "$REGION"
```

Do not use the compose password or `dev-only-change-me` in production.

## 4. Create PostgreSQL

Create a Cloud SQL PostgreSQL instance:

```bash
gcloud sql instances create "$INSTANCE" \
  --database-version=POSTGRES_16 \
  --tier=db-f1-micro \
  --region="$REGION" \
  --storage-type=SSD \
  --storage-size=10GB
```

For a production public app, use a small application-appropriate tier instead of `db-f1-micro` and review backups.

Create the database and application user:

```bash
gcloud sql databases create "$DATABASE" --instance="$INSTANCE"

read -s DB_PASSWORD
gcloud sql users create "$DATABASE_USER" \
  --instance="$INSTANCE" \
  --password="$DB_PASSWORD"
```

`read -s` prompts without displaying the password. Press Enter after typing it.

Save the password for later. A stronger security setup is Secret Manager rather than an ordinary environment variable.

## 5. Create secrets

Create a strong authentication secret:

```bash
openssl rand -hex 32 | gcloud secrets create fitness-auth-secret --data-file=-
```

Store the database password:

```bash
printf '%s' "$DB_PASSWORD" | gcloud secrets create fitness-db-password --data-file=-
```

If a secret already exists, add a new version:

```bash
printf '%s' 'NEW_VALUE' | gcloud secrets versions add SECRET_NAME --data-file=-
```

Grant Cloud Run access to secrets after the service account is known. If you use the default Cloud Run service account, the project number is usually:

```text
PROJECT_NUMBER-compute@developer.gserviceaccount.com
```

Find it with:

```bash
gcloud iam service-accounts list
```

Grant secret access:

```bash
export RUNTIME_SA="PROJECT_NUMBER-compute@developer.gserviceaccount.com"
gcloud projects add-iam-policy-binding "$GCP_PROJECT" \
  --member="serviceAccount:$RUNTIME_SA" \
  --role="roles/secretmanager.secretAccessor"

gcloud projects add-iam-policy-binding "$GCP_PROJECT" \
  --member="serviceAccount:$RUNTIME_SA" \
  --role="roles/cloudsql.client"
```

Optional Google sign-in secret:

```bash
printf '%s' 'YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com' \
  | gcloud secrets create fitness-google-client-id --data-file=-
```

Only create this if Google sign-in is enabled in the mobile and web clients.

## 6. Build and push the backend

Create a registry:

```bash
gcloud artifacts repositories create fitness \
  --repository-format=docker \
  --location="$REGION" \
  --description="Fitness App images"
```

Authenticate Docker:

```bash
gcloud auth configure-docker "$REGION-docker.pkg.dev"
```

Build and push:

```bash
export BACKEND_IMAGE="$REGION-docker.pkg.dev/$GCP_PROJECT/fitness/backend:latest"
docker build -t "$BACKEND_IMAGE" ./backend
docker push "$BACKEND_IMAGE"
```

Find the Cloud SQL connection name:

```bash
gcloud sql instances describe "$INSTANCE" --format="value(connectionName)"
```

It looks like:

```text
PROJECT_ID:REGION:INSTANCE
```

## 7. Deploy the backend

Set the Cloud SQL connection environment variable for the deployment command:

```bash
export SQL_CONNECTION="YOUR_PROJECT_ID:REGION:INSTANCE"
```

Use Cloud SQL Unix socket mode. Set `DATABASE_URL` with the Cloud SQL connection name as the `host` query parameter:

```text
postgresql://fitness:DATABASE_PASSWORD@/fitness?host=/cloudsql/YOUR_PROJECT_ID:REGION:INSTANCE
```

Because passwords must be URL-encoded, prefer setting Cloud SQL and database variables if the backend is extended to construct them. The current backend reads only `DATABASE_URL`.

Deploy the backend:

```bash
gcloud run deploy fitness-backend \
  --image="$BACKEND_IMAGE" \
  --region="$REGION" \
  --allow-unauthenticated \
  --port=8080 \
  --add-cloudsql-instances="$SQL_CONNECTION" \
  --set-env-vars="PORT=8080,SEED_DEMO=false,UPLOAD_DIR=/tmp/fitness-uploads" \
  --set-secrets="AUTH_SECRET=fitness-auth-secret:latest,DATABASE_URL=fitness-database-url:latest"
```

Create `fitness-database-url` in Secret Manager using the URL above. URL-encode special characters in the database password.

If you do not use Secret Manager for the database URL, remove `--set-secrets` for that value and use `--set-env-vars` instead. This is less secure and not recommended.

Test the service:

```bash
gcloud run services describe fitness-backend --region="$REGION" --format="value(status.url)"
```

Open the returned URL plus `/health`:

```text
https://SERVICE_ID.run.app/health
```

## 8. Configure CORS

Set the deployed API origin for the web app:

```bash
gcloud run services update fitness-backend \
  --region="$REGION" \
  --set-env-vars="CORS_ORIGIN=https://$WEB_DOMAIN"
```

This allows the Vite web app while keeping mobile web, another frontend domain, and Google OAuth origins separate. If several origins need access, the backend CORS middleware must be changed to support an allowlist or the extra domains must be listed by backend code.

For testing before DNS is configured, use the actual Cloud Run web URL as `CORS_ORIGIN` instead.

## 9. Build and deploy the Vite web app

The web app API URL is compiled into the JavaScript bundle. It cannot be changed by editing a Cloud Run environment variable after the image has been built.

Build with the final API HTTPS URL:

```bash
export WEB_IMAGE="$REGION-docker.pkg.dev/$GCP_PROJECT/fitness/webapp:latest"

docker build \
  --build-arg "VITE_API_URL=https://$API_DOMAIN" \
  -t "$WEB_IMAGE" \
  ./webapp

docker push "$WEB_IMAGE"
```

Before DNS exists, set `VITE_API_URL` to the backend Cloud Run URL ending at the service hostname, with no `/api` suffix.

Deploy:

```bash
gcloud run deploy fitness-webapp \
  --image="$WEB_IMAGE" \
  --region="$REGION" \
  --allow-unauthenticated \
  --port=5173
```

Because the current Vite container runs Nginx on port 5173, the Cloud Run `--port=5173` value is required.

Get the temporary URL:

```bash
gcloud run services describe fitness-webapp --region="$REGION" --format="value(status.url)"
```

## 10. Map custom domains

Map the web app:

```bash
gcloud run domain-mappings create \
  --service=fitness-webapp \
  --domain="$WEB_DOMAIN" \
  --region="$REGION"

gcloud run domain-mappings create \
  --service=fitness-backend \
  --domain="$API_DOMAIN" \
  --region="$REGION"
```

Cloud Run prints DNS records. Add those records at your domain registrar or DNS provider, then wait for certificate provisioning.

If DNS is outside GCP, add the exact CNAME or A/AAAA records printed by the command. Do not copy an example IP or CNAME without checking the command output.

After the domain is active, rebuild the web app if the API domain changes and set its CORS origin to:

```text
https://YOUR_WEB_DOMAIN
```

## 11. Deploy the Expo mobile web app

The mobile app is also containerized and uses:

- `EXPO_PUBLIC_API_URL`
- `EXPO_PUBLIC_DATA_SOURCE`
- `EXPO_PUBLIC_GOOGLE_CLIENT_ID`

For production database mode, set the API URL in `docker-compose.yml` or at Expo build time. Expo environment variables should be reviewed in `mobile/README.md` and `mobile/data/DataSource.tsx` before production.

Build and run as a Cloud Run service if needed:

```bash
export MOBILE_IMAGE="$REGION-docker.pkg.dev/$GCP_PROJECT/fitness/mobile:latest"
docker build -t "$MOBILE_IMAGE" ./mobile
docker push "$MOBILE_IMAGE"

gcloud run deploy fitness-mobile-web \
  --image="$MOBILE_IMAGE" \
  --region="$REGION" \
  --allow-unauthenticated \
  --port=19006
```

The existing mobile container command listens on Expo port 19006. Cloud Run will require `--port=19006`.

The API CORS origin must include every frontend origin that calls it, such as:

```text
https://fitness.example.com
https://mobile.example.com
```

Native iOS and Android builds use separate Google OAuth client IDs and are not covered by this web-only guide.

## 12. Profile photo storage limitation

The current backend stores uploaded avatars in `UPLOAD_DIR` and uses a local filesystem. Cloud Run containers are:

- Stateless
- Ephemeral
- Not guaranteed to retain files across deployments or instances

Before production traffic, avatar storage must be changed to durable object storage such as Google Cloud Storage.

Required production changes:

1. Create a GCS bucket.
2. Grant the backend service account `storage.objectAdmin` or a narrower custom role.
3. Add the GCS upload/download/delete implementation.
4. Store the public bucket URL or signed/public object path in `users.avatar_url`.
5. Remove or replace the Docker volume assumptions.
6. Set cache and CORS headers for public avatars.

Until this change is complete, deploy the backend on a stateful platform or accept that avatars may disappear. Do not rely on `/tmp/fitness-uploads` for production data.

## 13. Database initialization and seed data

The backend calls `init()` during startup. It creates or updates the schema before listening.

Keep `SEED_DEMO=false` for production.

For local demo data only:

```bash
SEED_DEMO=true docker compose up
```

The demo login is:

```text
labib@example.com
password123
```

Never use demo accounts or seed data in production.

To create the production database backup policy:

```bash
gcloud sql instances patch "$INSTANCE" \
  --backup-start-time=03:00 \
  --enable-bin-log
```

Review Cloud SQL pricing and backup settings in the GCP console. Test restoration before launch.

## 14. Google sign-in setup

Google sign-in is currently switched off in the mobile app and is not implemented in the new Vite web app. The backend Google route remains available.

To enable it:

1. Create an OAuth 2.0 Web application client in Google Cloud Console.
2. Add authorized JavaScript origins:

```text
https://fitness.example.com
http://localhost:5173
```

3. Add authorized redirect URIs when using a redirect-based OAuth library.
4. Set `GOOGLE_CLIENT_ID` on the backend.
5. Add the same client ID to the web app build if a web login component is added.
6. Update the mobile app only after configuring native and web client IDs separately.

Do not expose a Google OAuth client secret in the Vite frontend. Public web OAuth and backend token verification use a client ID, not a client secret.

## 15. Security checklist

Before public launch:

- Generate a unique `AUTH_SECRET` and rotate it if exposed.
- Never commit `.env` or passwords.
- Use HTTPS for API and frontend domains.
- Set a restrictive CORS origin allowlist.
- Configure Cloud SQL private IP or a secure access pattern.
- Use Cloud SQL backups and test restoration.
- Replace demo users and `SEED_DEMO=true`.
- Add rate limiting to authentication and message endpoints.
- Add CSRF protection if authentication moves from bearer storage to cookies.
- Move avatars to Cloud Storage.
- Restrict GCP IAM roles to deployment and runtime identities.
- Add monitoring, uptime checks, and error reporting.
- Review logs for sensitive values.
- Terminate old container revisions after confirming the deployment.

## 16. Alternative production options

### Easier platform, lower operations

- Render: managed PostgreSQL, Docker backend, Docker web service
- Railway: PostgreSQL and container services
- Fly.io: managed PostgreSQL and Docker apps
- Azure Container Apps: PostgreSQL and containers
- AWS ECS/Fargate: RDS PostgreSQL and containers

The compose services map directly to those platforms, but all platforms require:

- A public `DATABASE_URL`
- `AUTH_SECRET`
- `CORS_ORIGIN`
- A stable frontend build-time API URL
- Durable avatar storage

### Frontend-only deployment

Deploy `webapp/dist` to:

- Cloud Run
- Firebase Hosting
- Netlify
- Vercel
- Cloudflare Pages

The backend can remain on any managed host. `VITE_API_URL` must point to the final HTTPS API.

## 17. Pre-launch verification

Run these locally before deployment:

```bash
cd backend
npm test

cd ../webapp
npm run lint
npm run build

cd ..
docker compose config >/dev/null
docker compose build
```

After deployment, verify:

```text
GET  https://api.example.com/health
POST https://api.example.com/auth/login
GET  https://api.example.com/exercises
GET  https://web.example.com/
```

Confirm:

- Login and sign-up work.
- Logs load and filters work.
- Add and edit logs work.
- Profiles and avatars render.
- Explore, messages, and chat work.
- Logout removes the browser session.
- Refreshing a nested route does not return 404.
- API errors are visible but do not expose stack traces or secrets.

## 18. Updating deployments

Backend:

```bash
export BACKEND_IMAGE="$REGION-docker.pkg.dev/$GCP_PROJECT/fitness/backend:$(git rev-parse --short HEAD)"
docker build -t "$BACKEND_IMAGE" ./backend
docker push "$BACKEND_IMAGE"
gcloud run deploy fitness-backend --image="$BACKEND_IMAGE" --region="$REGION"
```

Vite web app:

```bash
export WEB_IMAGE="$REGION-docker.pkg.dev/$GCP_PROJECT/fitness/webapp:$(git rev-parse --short HEAD)"
docker build --build-arg "VITE_API_URL=https://$API_DOMAIN" -t "$WEB_IMAGE" ./webapp
docker push "$WEB_IMAGE"
gcloud run deploy fitness-webapp --image="$WEB_IMAGE" --region="$REGION" --port=5173
```

When changing `VITE_API_URL`, rebuild the web image. A changed Cloud Run environment variable alone will not change an existing Vite bundle.

## 19. Rollback

List revisions:

```bash
gcloud run revisions list --service=fitness-backend --region="$REGION"
gcloud run revisions list --service=fitness-webapp --region="$REGION"
```

Redirect traffic to a known revision:

```bash
gcloud run services update-traffic fitness-backend \
  --region="$REGION" \
  --to-revisions=REVISION_NAME=100

gcloud run services update-traffic fitness-webapp \
  --region="$REGION" \
  --to-revisions=REVISION_NAME=100
```

Database rollback is separate. Restore from a Cloud SQL backup or perform a reviewed migration rollback. Never roll back application containers while an incompatible database migration is in progress.
