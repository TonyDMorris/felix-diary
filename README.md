# Felix's Diary

A stripped-down, kid-friendly interactive diary for an 8-year-old.

- **Frontend:** Next.js 15 (App Router) at `/` (public latest entry) and `/admin` (single-user editor).
- **Backend:** Go (chi, pgx, aws-sdk-go-v2) at `/api/v1`.
- **Storage:** Postgres for data, Redis for sessions, Cloudflare R2 (or MinIO locally) for media.

## Quick start (local)

The backend stack (Postgres, Redis, MinIO, API) runs in docker-compose. The
Next.js front-end runs directly with `npm run dev` against it.

```sh
cp .env.example .env
make up                 # postgres + redis + minio + api in docker
cd web && npm install   # one-time
npm run dev             # starts Next at http://localhost:3000
```

Then visit:

- Public site: <http://localhost:3000>
- Admin: <http://localhost:3000/admin>
- MinIO console: <http://localhost:59001> (user `miniouser`, password `miniopass123`)
- API (direct): <http://localhost:58080/api/v1/health>

> Host ports are remapped (Postgres 55432, Redis 56379, MinIO 59000/59001, API 58080)
> to avoid colliding with other local projects. The Next dev server proxies
> `/api/*` to <http://localhost:58080> via `web/.env.development` so cookies stay
> first-party at `localhost:3000`.

Default admin login is whatever you set in `.env` (`felix` / `changeme` out of the box — change this).

## Layout

- `api/` — Go backend
- `web/` — Next.js frontend
- `deploy/k3s/` — Kubernetes manifests for self-host on k3s
- `docker-compose.yml` — local dev stack (postgres, redis, minio, api, web)
