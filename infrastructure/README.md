# Local Compose foundation

This is a partial local stack: PostgreSQL and the backend health endpoint. Wallet, migrations, Simulator and Admin Web are not yet connected. Never use production data or credentials.

Copy `.env.example` to `.env` locally and replace the placeholder password in both values. The repo ignores `.env`. From this directory, run `docker compose --env-file .env -f compose.yaml up --build`; verify `http://127.0.0.1:3000/api/v1/health`. PostgreSQL has no published host port; the backend is bound to loopback on the host. Stop with `docker compose --env-file .env -f compose.yaml down` to retain the named database volume.

The backend does not yet open a database connection. This file does not claim migration, authentication or payment readiness. Add services only when their contracts and security boundaries are approved.
