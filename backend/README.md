# FastAPI backend

A FastAPI implementation of the existing Node/Express API. Endpoints mirror the current routes under `api/` and load JSON assets from the repository data directories by default.

## Development

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload
```

Configuration is managed through environment variables (see `backend/app/core/config.py` and `backend/app/.env.example`).

Security defaults (fail closed):

- `ENVIRONMENT` defaults to `prod` when unset. Every router except `/health` then requires the `X-API-KEY` header to match `API_KEY`.
- The API-key check is skipped only when `ENVIRONMENT=local` **and** `ALLOW_INSECURE_LOCAL=1` are both set. For a keyless local server: `ENVIRONMENT=local ALLOW_INSECURE_LOCAL=1 API_KEY=unused uvicorn main:app --reload` (run from `backend/app`).
- `/docs`, `/redoc` and `/openapi.json` are served only when `ENVIRONMENT` is `local` or `dev`.

 Defaults point at the existing `api` data folders so the server can run without additional setup. Configure Stripe keys to enable payment endpoints:

- `STRIPE_SECRET_KEY`
- `STRIPE_PUBLISHABLE_KEY`
- `FRONTEND_URL` (optional, defaults to `https://kokkaidoc.com`)

## Docker

The build context is `backend/` (the same context CDK uses). The image runs as the non-root user `app` (uid 10001):

```bash
docker build -t kokkai-backend backend/
docker run -p 8000:8000 --env-file backend/app/.env kokkai-backend
```
