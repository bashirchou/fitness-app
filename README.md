# Fitness App

A social fitness app for lifters. This repo is currently just the skeleton; no features yet.

```
backend/   Node.js + Express API (Dockerized, Cloud Run ready, listens on $PORT)
mobile/    React Native + Expo app (shows "Fitness App")
docker-compose.yml   Local backend + PostgreSQL
.github/workflows/   CI (backend tests + Docker build)
```

## Backend
```
cd backend && npm install && npm start   # http://localhost:8080/health
npm test
```
Run backend + database + frontend together:
```
docker compose up --build
```
Services:
- Backend API: http://localhost:8080/health
- Mobile frontend (Expo web): http://localhost:19006

## Mobile
```
cd mobile && npm install && npm start
```

## Planned next steps
Database schema (User → Workouts → WorkoutExercises → WorkoutSets), workout logging, PRs,
then deployment to GCP (Cloud Run + Cloud SQL) and Terraform.
