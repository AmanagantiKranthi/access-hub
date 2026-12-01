# AccessHub Deployment Guide

## 1. Local Development (hot reload)

```bash
npm run db:up        # PostgreSQL only
npm run dev          # http://localhost:3000
```

## 2. Local Full Stack in Docker

Runs the app exactly as it would run in production (production dependencies only,
non-root user, health checks), against the same PostgreSQL container.

```bash
npm run stack:up       # build image + start db and app
npm run stack:status   # both containers should be (healthy)
npm run stack:logs     # follow app logs
npm run stack:down     # stop (data is kept in the pgdata volume)
```

Open http://localhost:8080 (`APP_PORT` in `.env`).

On a **new machine** the schema is created automatically on the first start
(`db/schema.sql` is mounted into `/docker-entrypoint-initdb.d`). Then create the first
admin as described in the README.

## 3. Production Checklist

| Item | Setting / Action |
|---|---|
| HTTPS | Put the app behind a reverse proxy with TLS (Caddy, Nginx, or the platform's HTTPS) |
| `HTTPS_ENABLED` | `true` (enables secure cookies and HSTS) |
| `TRUST_PROXY` | `1` when exactly one proxy sits in front of the app |
| `NODE_ENV` | `production` (set by the Dockerfile) |
| `SESSION_SECRET` | New random value (48+ bytes), never reused from development |
| `POSTGRES_PASSWORD` | Strong, unique; stored in the platform's secret manager, never in Git |
| Database port | Do **not** expose 5432 to the internet (local binding / private network only) |
| Backups | Automated daily `pg_dump`, copied off the server, restore tested |
| Updates | `npm audit` and base image updates on a regular schedule |
| Monitoring | Uptime check on `/api/health`, log collection |

## 4. Hosting Options

| Option | How |
|---|---|
| VPS (any cloud) | Install Docker, copy the repo, create `.env`, `docker compose --profile full up -d --build`, add Caddy/Nginx for HTTPS |
| PaaS (Render, Railway, Fly.io...) | Deploy from the `Dockerfile`, use a managed PostgreSQL, set the environment variables in the dashboard, run `db/schema.sql` once |

## 5. Backup and Restore

**Backup** (written inside the container, then copied out; avoids shell encoding issues
with binary output):

```bash
docker compose exec db pg_dump -U accesshub_user -d accesshub_db --format=custom -f /tmp/accesshub.dump
mkdir backups
docker compose cp db:/tmp/accesshub.dump ./backups/accesshub.dump
```

**Restore** (replaces existing objects):

```bash
docker compose cp ./backups/accesshub.dump db:/tmp/accesshub.dump
docker compose exec db pg_restore -U accesshub_user -d accesshub_db --clean --if-exists /tmp/accesshub.dump
```

`backups/` and `*.dump` are git-ignored: backups contain real user data.