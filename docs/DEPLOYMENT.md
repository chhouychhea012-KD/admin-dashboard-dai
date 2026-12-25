# Deployment

## Docker Compose

Run `docker compose up --build -d` from the repository root after configuring `.env`. Compose builds `frontend/` and `backend/` and starts PostgreSQL with a persistent volume. See the [root README](../README.md) for initial provisioning.

## Production considerations

Terminate TLS at a trusted reverse proxy. Set `APP_SECURE_COOKIE=true` and `APP_ALLOWED_ORIGINS` to the exact public origin. Keep the API and PostgreSQL private. Configure `NEXT_SERVER_API_BASE_URL` for the frontend at build and runtime so it can reach the API. Remove bootstrap credentials after provisioning and store secrets outside source control.

Back up the database and test restoration in an isolated database. The scripts in `scripts/` require PowerShell and the `age` CLI. Follow the [release checklist](release-checklist.md).
