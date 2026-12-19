<p align="center">
  <img src="docs/assets/logo.png" alt="Naji logo" width="110">
</p>

<h1 align="center">Naji</h1>

<p align="center">
  Know your profit. Track trades, services, inventory, customers, and communities across games.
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
- Retroactive edits and deletes reprice later balances and profits. A sale can be recorded before its purchase; the pile's quantity may go negative, and a purchase dated before the sale recalculates the profit.
- Filters and period kept in the URL, so a reload or a shared link restores the same view.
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

4. Start Postgres (dev and test databases) and MinIO (S3 API on port 9000):

   ```bash
   docker compose up -d
   ```

5. Apply the migrations:

   ```bash
   pnpm --filter @naji/database db:deploy
   ```

## Usage

Start the API and the web app:

```bash
pnpm dev
```

Open `http://localhost:5173` and create an account. The web app proxies `/api` to the API on port 3000.

To explore the app with data, load the demo account (`demo@naji.dev` / `naji-demo-123`, 60 days of trades):

```bash
pnpm db:seed
```

## Architecture

- `apps/api`: NestJS API with auth, catalog, customers, transactions, performance, and inventory.
- `apps/web`: React SPA with TanStack Router and Query, Tailwind, shadcn, and Recharts.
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

`compose.prod.yaml` runs Postgres, the migrations, the API, and Caddy, which serves the SPA, terminates TLS, and proxies `/api`. Object storage is AWS S3 or R2 via host `S3_*`; there is no MinIO in production.

```bash
POSTGRES_PASSWORD=<password> BETTER_AUTH_SECRET=<secret> DOMAIN=<domain> docker compose -f compose.prod.yaml up -d --build
```

## Docs

- [Architecture](ARCHITECTURE.md): modules, boundaries, the ledger, and auth.
- [Product](PRODUCT.md): vocabulary and business rules.
- [Design](DESIGN.md): visual identity, components, and the UI checks.
