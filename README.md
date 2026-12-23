<p align="center">
  <img src="docs/assets/logo.png" alt="Naji logo" width="110">
</p>

<h1 align="center">Naji</h1>

<p align="center">
  Manage your operations in virtual economies: trades, services, inventory, customers, and profit.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white" alt="NestJS">
  <img src="https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white" alt="Prisma">
  <img src="https://img.shields.io/badge/Zod-3E67B1?logo=zod&logoColor=white" alt="Zod">
</p>

## Features

- Purchases and sales of items, characters, and currencies per game, account, and server, with stock and weighted-average cost recalculated on every change.
- Services, fixed or hourly, tracked from in progress to completed, and counted in sales and profit.
- Realized profit, margin, and ROI per period, with rankings for games, customers, communities, assets, and services.
- Inventory with the cost tied up in stock and how long each asset has been held.
- Customers and communities with their own summaries, and a catalog of games, accounts, servers, categories, assets, and services.
- Retroactive edits and deletes reprice later balances and profits. A sale can be recorded before its purchase; the pile stays at zero, and a purchase dated before the sale recalculates the profit.
- Filters and period kept in the URL, so a reload or a shared link restores the same view.
- Log in with email, Google, or Discord.
- Connect an AI app such as Claude or ChatGPT over MCP, with read, write, or full access that you can revoke at any time.
- Interface in English and Portuguese (Brazil).

## Setup

Requires Node.js 26, pnpm, and Docker.

1. Install the dependencies:

   ```bash
   pnpm install
   ```

2. Copy the environment file:

   ```bash
   cp .env.example .env
   ```

3. Set `BETTER_AUTH_SECRET` in `.env` to a random string of 32 or more characters.

4. Optional: set the `GOOGLE_*` and `DISCORD_*` keys to real OAuth clients to try social sign-in (see the redirect URIs under deployment).

5. Start Postgres (dev and test databases), MinIO (S3 API on port 9000), and Mailpit (SMTP on 1025; the inbox with the confirmation and reset emails is at http://localhost:8025):

   ```bash
   docker compose up -d
   ```

6. Apply the migrations:

   ```bash
   pnpm --filter @naji/database db:deploy
   ```

## Usage

Start the API and the web app:

```bash
pnpm dev
```

Open `http://localhost:5173` and create an account. The web app proxies `/api` to the API on port 3000.

To explore the app with data, load the demo account (`demo@naji.dev` / `naji-demo-123`, 60 days of trades, plus services and communities):

```bash
pnpm db:seed
```

## Architecture

- `apps/api`: NestJS API with auth, catalog, customers, communities, transactions, performance, inventory, the MCP endpoint, and the change stream.
- `apps/web`: React SPA with TanStack Router and Query, Tailwind, shadcn, and Recharts.
- `apps/video`: Remotion source of the landing page tour, installed on its own.
- `packages/schemas`: Zod contracts shared by the API and the web app.
- `packages/database`: Prisma schema, migrations, and client.

Only the `transactions` module writes inventory. It replays the affected stock inside one database transaction, so balances and profits stay consistent.

## Development

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The API integration tests use the `naji_test` database from the same Postgres container and the `naji-test` MinIO bucket. Run `pnpm format` to format the code.

## Deploy

`compose.prod.yaml` runs Postgres, the migrations, the API, and Caddy, which serves the SPA, terminates TLS, and proxies `/api`. Object storage is AWS S3 or Cloudflare R2 via host `S3_*`; there is no MinIO in production.

Email goes through SMTP. For Resend, add the domain in its dashboard, publish the DKIM and SPF records it shows plus a DMARC record (`v=DMARC1; p=none` at `_dmarc`), wait until the domain is verified, and create an API key. Then set `SMTP_HOST=smtp.resend.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=resend`, `SMTP_PASSWORD=<api key>`, and `MAIL_FROM` on that domain (for example `Naji <no-reply@domain>`). `DOMAIN` is also the host of the links in the emails.

Cloudflare sits in front of Caddy. Proxy the domain (orange cloud) and set SSL/TLS to Full (strict); Caddy keeps issuing its own certificate. Caddy trusts only Cloudflare's published ranges (`docker/caddy/Caddyfile`, from cloudflare.com/ips) and forwards `CF-Connecting-IP` as the client address, so the rate limits see the real visitor. For R2, create a bucket and an API token with Object Read & Write on it, then set `S3_ENDPOINT=https://<account id>.r2.cloudflarestorage.com`, `S3_REGION=auto`, `S3_BUCKET`, and the token's `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`.

Social sign-in needs an OAuth client for Google (Google Cloud Console, Web application) and for Discord (Developer Portal, OAuth2). Register `https://<domain>/api/auth/callback/google` and `https://<domain>/api/auth/callback/discord` as redirect URIs. In development the redirects are `http://localhost:5173/api/auth/callback/google` and `.../discord`; the placeholders in `.env.example` start the app, but signing in with a provider needs real credentials.

```bash
POSTGRES_PASSWORD=<password> BETTER_AUTH_SECRET=<secret> DOMAIN=<domain> \
SMTP_HOST=<host> SMTP_PORT=<port> SMTP_SECURE=<true|false> SMTP_USER=<user> SMTP_PASSWORD=<password> MAIL_FROM=<sender> \
GOOGLE_CLIENT_ID=<id> GOOGLE_CLIENT_SECRET=<secret> DISCORD_CLIENT_ID=<id> DISCORD_CLIENT_SECRET=<secret> \
docker compose -f compose.prod.yaml up -d --build
```

## Docs

- [Architecture](ARCHITECTURE.md): modules, boundaries, the ledger, and auth.
- [Product](PRODUCT.md): vocabulary and business rules.
- [Design](DESIGN.md): visual identity, components, and the UI checks.
