# ARCHITECTURE.md

Naji is a pnpm and Turborepo monorepo: one NestJS API process and one static React SPA over PostgreSQL. Code is the source of current behavior; this file keeps boundaries and reasons.

## Pieces

| Path                       | Owns                                                                                                                                                                                                  | Status                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `apps/api`                 | HTTP, config, errors, validation, Prisma access, auth, catalog, customers, transaction writes, reads, duplicate protection, and the dashboard                                                         | Implemented: auth, catalog, customers, transactions, stock balance, dashboard   |
| `apps/web`                 | React SPA: Vite, Tailwind 4, shadcn, TanStack Router file routes, TanStack Query, Recharts through the shadcn `chart`, `apiFetch`                                                                     | Implemented: shell, auth, dashboard, transactions, customers, games, categories |
| `packages/schemas`         | Zod contracts and inferred types. `common.ts` (`moneySchema`, `isoDateSchema`, `paginationQuerySchema`, `apiErrorSchema`), `auth.ts`, `catalog.ts`, `customers.ts`, `transactions.ts`, `dashboard.ts` | Implemented: common, auth, catalog, customers, transactions, dashboard          |
| `packages/database`        | Prisma 7 with the `pg` adapter, migrations, generated client                                                                                                                                          | Implemented: auth, catalog, customer, stock, and transaction models             |
| `compose.yaml`             | Postgres for the dev and test databases                                                                                                                                                               | Implemented                                                                     |
| `.github/workflows/ci.yml` | Lint, typecheck, test with Postgres, build                                                                                                                                                            | Implemented                                                                     |
| `Dockerfile`               | Multi-stage build with `api` and `web` (Caddy plus the SPA build) targets                                                                                                                             | Implemented                                                                     |
| `compose.prod.yaml`        | Production stack: Postgres, one-shot migrations, API, Caddy                                                                                                                                           | Implemented                                                                     |
| `deploy/Caddyfile`         | Production edge: TLS, security headers, asset caching, SPA fallback, `/api` proxy                                                                                                                     | Implemented                                                                     |

Dependency direction: `web -> schemas`; `api -> schemas, database`; `schemas` and `database` never import apps; `schemas` does not import `database`.

Topology: in development Vite proxies `/api` to the API (3000 from 5173), so everything is same-origin: plain cookies, no CORS. In production Caddy is the only published service: it terminates TLS, serves the SPA, and proxies `/api` to the API, so the browser stays same-origin there too. The API and Postgres are not exposed.

## API (`apps/api`)

Implemented:

- `app/`: `AppModule`, a global `ConfigModule` exposing validated env under the `APP_CONFIG` token, `create-app` (shared by `main.ts` and tests).
- `seed/`: the `pnpm db:seed` entry, a second process that boots a standalone Nest context and writes the demo account only through the real services (so stock and average cost stay correct). Refuses to run in production and skips users that already have data.
- `shared/http`: `AppError`, `HttpErrorFilter` (maps errors to `apiErrorSchema`), `ZodValidationPipe`.
- `shared/prisma`: `PrismaService`.
- `shared/money`: Decimal precision and quantity conversion for the ledger and mappers.
- `shared/date`: calendar dates as `YYYY-MM-DD`.
- Build uses SWC through the Nest CLI. Unit tests are colocated (`*.test.ts`); integration helpers live in `apps/api/test/support` (database, global setup, HTTP).

`src/modules/` holds `auth`, `catalog` (games, accounts, worlds, categories, assets), `customers` (with per-customer summaries), `transactions` (list, suggestion, create, update, delete, stock balance, `ledger`, and `idempotency`), and `dashboard` (summary, series, top customers, top assets, and inventory; read only). Each Nest module holds `*.module.ts`, `*.controller.ts`, `*.service.ts`; no repository layer, services use `PrismaService`.

## Web (`apps/web`)

Routes in `routes/` only declare the path and search schema and render a component from `pages/`; components live in `components/<area>/` (including `values`, `charts`, `effects`, `account`, `layout`, `filters`, `ui`); data hooks in `hooks/`; and cross-cutting helpers in `shared/` (`api`, `auth`, `filters`, `format`, `forms`, `id`).

- Server state lives in TanStack Query; every request goes through `apiFetch`, and responses are parsed with the schemas from `packages/schemas`.
- Filters, period, search text, page, and the dashboard `granularity` live in the URL search params, validated by the Zod schemas in `shared/filters/search.ts`. Ranking metrics on top customers and top assets are local view state. A reload or a shared link restores the URL view, and filters of other screens link to it (a dashboard ranking opens Transactions with the same period and filters).
- Money is rendered only through `components/values` (`Money`, `SignedAmount`) so every amount shows as `R$ 1.234,56`.

## Data owners

- `catalog` writes games, accounts, worlds, categories, assets.
- `customers` writes customers.
- `transactions` is the only writer of `Transaction`, `Stock`, and `IdempotencyKey`. Creating a purchase may also insert a new asset or customer in the same ledger transaction so stock stays consistent.
- `dashboard` and the customer summary only read.

Every domain table carries `userId` and every query filters by it; another user's resource answers 404.

## Ledger

Lives in `modules/transactions/ledger/`. A pure `replay` function computes balances per stock; `writer.ts` locks and applies it. The `NULLS NOT DISTINCT` unique on stock is hand-written in the `transactions` migration.

- Stock identity: user, game, account, asset, world. The game currency has no world.
- Order: `(occurredOn, sequence)`; `sequence` is registration order and breaks ties.
- Writes run in one interactive `prisma.$transaction` at `READ COMMITTED`: validate, resolve affected stocks, lock them with `SELECT ... FOR UPDATE` ordered by id, apply the change, replay from the earliest affected point, save derived fields. A failed replay (`INSUFFICIENT_BALANCE`) rolls everything back.
- Precision: `total` has 2 decimals; cost, cost of sale, and profit have 10 (`ROUND_HALF_EVEN`). Display rounds to 2 decimals.
- Duplicate protection: `POST /api/transactions` takes an `Idempotency-Key`; same key and body returns the stored response, a different body returns `422 IDEMPOTENCY_KEY_REUSED`.

Why recalculate on write: retroactive edits and deletes must update later balances and profits atomically, and the stock lock serializes concurrent writes to one stock while other stocks run in parallel.

## Auth

BetterAuth with email and password, argon2id hashing, an httpOnly cookie session (7 days), and the Prisma adapter. Its `account` model is renamed `AuthAccount` so `Account` stays the MMORPG account. A global `SessionGuard` protects every route except BetterAuth's. Writes also require a trusted `Origin` and `application/json` (CSRF).

## Contracts

All request and response shapes are Zod schemas in `packages/schemas`; the API validates with them and the web infers types from them. Money travels as decimal strings, quantities as safe integers (stored as `bigint`), dates as `YYYY-MM-DD`.

## Key decisions

- **Modular monolith** with no repository layer: the domain is small and one process keeps the ledger transactional.
- **Recalc-on-write ledger** over derived reads: balances are stored per transaction so listing and dashboards stay cheap.
- **BetterAuth** over hand-rolled sessions: tested credential and session handling inside the same API.
