# ARCHITECTURE.md

Naji is a pnpm and Turborepo monorepo: one NestJS API process and one static React SPA over PostgreSQL. Sections marked _Planned_ are fixed by the design but not built yet; code is the source of current behavior.

## Pieces

| Path                       | Owns                                                                                                                                                                                                  | Status                                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `apps/api`                 | HTTP, config, errors, validation, Prisma access, auth, catalog, customers, transaction writes, reads, duplicate protection, and the dashboard                                                         | Implemented: auth, catalog, customers, transactions, stock balance, dashboard. Others _Planned_ |
| `apps/web`                 | React SPA: Vite, Tailwind 4, shadcn (button, input, label), TanStack Router file routes, TanStack Query, `apiFetch`                                                                                   | Implemented: shell, auth, transactions, customers, games, settings. Dashboard _Planned_         |
| `packages/schemas`         | Zod contracts and inferred types. `common.ts` (`moneySchema`, `isoDateSchema`, `paginationQuerySchema`, `apiErrorSchema`), `auth.ts`, `catalog.ts`, `customers.ts`, `transactions.ts`, `dashboard.ts` | Implemented: common, auth, catalog, customers, transactions, dashboard                          |
| `packages/database`        | Prisma 7 with the `pg` adapter, migrations, generated client                                                                                                                                          | Implemented: auth, catalog, customer, stock, and transaction models                             |
| `compose.yaml`             | Postgres for the dev and test databases                                                                                                                                                               | Implemented                                                                                     |
| `.github/workflows/ci.yml` | Lint, typecheck, test with Postgres, build                                                                                                                                                            | Implemented                                                                                     |
| `Dockerfile`               | Multi-stage build with `api` and `web` (Caddy plus the SPA build) targets                                                                                                                             | Implemented                                                                                     |
| `compose.prod.yaml`        | Production stack: Postgres, one-shot migrations, API, Caddy                                                                                                                                           | Implemented                                                                                     |
| `deploy/Caddyfile`         | Production edge: TLS, security headers, asset caching, SPA fallback, `/api` proxy                                                                                                                     | Implemented                                                                                     |

Dependency direction: `web -> schemas`; `api -> schemas, database`; `schemas` and `database` never import apps; `schemas` does not import `database`.

Topology: in development Vite proxies `/api` to the API (3000 from 5173), so everything is same-origin: plain cookies, no CORS. In production Caddy is the only published service: it terminates TLS, serves the SPA, and proxies `/api` to the API, so the browser stays same-origin there too. The API and Postgres are not exposed.

## API (`apps/api`)

Implemented:

- `app/`: `AppModule`, a global `ConfigModule` exposing validated env under the `APP_CONFIG` token, `create-app` (shared by `main.ts` and tests).
- `shared/http`: `AppError`, `HttpErrorFilter` (maps errors to `apiErrorSchema`), `ZodValidationPipe`.
- `shared/prisma`: `PrismaService`.
- Build uses SWC through the Nest CLI. Unit tests are colocated (`*.test.ts`); integration helpers live in `apps/api/test/support` (database, global setup, HTTP).

`src/modules/` holds `auth`, `catalog` (games, accounts, worlds, categories, assets), `customers` (with per-customer summaries), and `transactions` (list, suggestion, create, update, delete, stock balance, `ledger`, and `idempotency`), and `dashboard` (summary with previous period, series, top customers, top assets, and inventory; read only). Each Nest module holds `*.module.ts`, `*.controller.ts`, `*.service.ts`; no repository layer, services use `PrismaService`.

## Data owners

- `catalog` (Implemented) writes games, accounts, worlds, categories, assets.
- `customers` (Implemented) writes customers.
- `transactions` is the only writer of `Transaction`, `Stock`, and `IdempotencyKey`.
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
