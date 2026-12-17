# ARCHITECTURE.md

Naji is a pnpm and Turborepo monorepo: one NestJS API process and one static React SPA over PostgreSQL. Code is the source of current behavior; this file keeps boundaries and reasons.

## Pieces

| Path                       | Owns                                                                                                                                                                                                                                      | Status                                                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `apps/api`                 | HTTP, config, errors, validation, Prisma access, auth, catalog, customers, communities, transaction writes, reads, duplicate protection, performance, and inventory                                                                       | Implemented: auth, catalog, customers, communities, transactions, stock balance, performance, inventory   |
| `apps/web`                 | React SPA: Vite, Tailwind 4, shadcn, TanStack Router file routes, TanStack Query, Recharts through the shadcn `chart`, `apiFetch`                                                                                                         | Implemented: shell, auth, performance, inventory, transactions, customers, communities, games, categories |
| `packages/schemas`         | Zod contracts and inferred types. `common.ts` (`moneySchema`, `isoDateSchema`, `paginationQuerySchema`, `apiErrorSchema`), `auth.ts`, `catalog.ts`, `customers.ts`, `communities.ts`, `transactions.ts`, `performance.ts`, `inventory.ts` | Implemented: common, auth, catalog, customers, communities, transactions, performance, inventory          |
| `packages/database`        | Prisma 7 with the `pg` adapter, migrations, generated client                                                                                                                                                                              | Implemented: auth, catalog, customer, community, stock, transaction, and transaction media models         |
| `compose.yaml`             | Postgres for the dev and test databases, MinIO for local S3 (API 9000, console 9001)                                                                                                                                                      | Implemented                                                                                               |
| `.github/workflows/ci.yml` | Lint, typecheck, test with Postgres and MinIO, build                                                                                                                                                                                      | Implemented                                                                                               |
| `Dockerfile`               | Multi-stage build with `api` and `web` (Caddy plus the SPA build) targets                                                                                                                                                                 | Implemented                                                                                               |
| `compose.prod.yaml`        | Production stack: Postgres, one-shot migrations, API, Caddy. Host `S3_*` (AWS S3 or R2). No MinIO                                                                                                                                         | Implemented                                                                                               |
| `docker/caddy/Caddyfile`   | Production edge: TLS, security headers, asset caching, SPA fallback, `/api` proxy                                                                                                                                                         | Implemented                                                                                               |

Dependency direction: `web -> schemas`; `api -> schemas, database`; `schemas` and `database` never import apps; `schemas` does not import `database`.

Topology: in development Vite proxies `/api` to the API (3000 from 5173), so everything is same-origin: plain cookies, no CORS. In production Caddy is the only published service: it terminates TLS, serves the SPA, and proxies `/api` to the API, so the browser stays same-origin there too. The API and Postgres are not exposed.

## API (`apps/api`)

Implemented:

- `app/`: `AppModule` and `create-app` (shared by `main.ts` and tests).
- `shared/config`: `loadConfig`, the `AppConfig` type, and a global `ConfigModule` exposing the validated env under the `APP_CONFIG` token.
- `seed/`: the `pnpm db:seed` entry, a second process that boots a standalone Nest context and writes the demo account only through the real services (so stock and average cost stay correct). Refuses to run in production and skips users that already have data.
- `shared/http`: `AppError`, `HttpErrorFilter` (maps errors to `apiErrorSchema`), `ZodValidationPipe`, `OriginGuard`.
- `shared/prisma`: `PrismaService` and query helpers: `filtersWhere` (the shared filters for performance and inventory), `dateRange`, and `uniqueName`.
- `shared/idempotency`: `idempotent(tx, { userId, key, body }, work)` claims the `Idempotency-Key` inside the caller's database transaction, replays the stored response for the same body, and refuses a different body with `422 IDEMPOTENCY_KEY_REUSED`; the `IdempotencyKey` decorator reads the header. An endpoint opts in by wrapping its write with it.
- `shared/money`: Decimal precision and quantity conversion for the ledger and mappers.
- `shared/date`: calendar dates as `YYYY-MM-DD`, and trade timestamps to the minute as `YYYY-MM-DDTHH:mm`.
- `shared/storage` owns the S3 client. `StorageModule` exports `StorageService` with `put`, `get`, `delete`, and `ensureBucket`. Startup creates the configured bucket in development and tests with a custom endpoint. Production startup skips bucket creation so the API can run without CreateBucket permission. Transactions own attachment keys, metadata, and lifecycle.
- Build uses SWC through the Nest CLI. Tests, unit and integration, live in a `tests/` folder next to the code they cover (`modules/catalog/tests/catalog.test.ts`); the same holds in `apps/web` and `packages/schemas`. Integration helpers live in `apps/api/test/support` (database, global setup, HTTP) and web helpers in `apps/web/test`.

`src/modules/` holds `auth`, `catalog` (games, accounts, servers, categories, assets), `customers` (with per-customer summaries and community links), `communities` (with per-community summaries), `transactions` (list, linked row location, suggestion, create, update, delete, and the `media` and `ledger` folders), `performance` (summary, series, top customers, top communities, top assets, top games, and top categories; read only), and `inventory` (stock per asset with its account and server breakdown, and the per-asset stock balance at `GET /api/inventory/balance`; read only). Each Nest module holds `*.module.ts`, `*.controller.ts`, `*.service.ts`, and `*.repository.ts`. A repository owns the module's Prisma queries and takes `userId` first; the service decides, maps rows to contracts, and raises `AppError`. `transactions` has two (`transactions.repository.ts` and `media/media.repository.ts`). Its repository exposes `transact` and takes the transaction client as the first argument of the methods that run inside the ledger write; the `ledger/` helpers and `shared/idempotency` still use that client directly, and `auth` keeps the BetterAuth Prisma adapter.

Performance read endpoints share the `/api/performance/` prefix. The `communityId` filter keeps a transaction when its customer belongs to any selected community: Performance expresses it as a relation filter in `PerformanceRepository`, and the Transactions list as a subquery on `customerCommunity`. `filtersWhere` does not carry it because Inventory shares that helper and `Stock` has no customer. Community summaries and Top communities fold per-customer trade totals over the memberships, because Prisma cannot group by a relation.

## Web (`apps/web`)

The authenticated web root leads to `/performance`. Routes in `routes/` only declare the path and search schema and render a component from `pages/`; components live in `components/<area>/` (including `values`, `charts`, `effects`, `account`, `layout`, `filters`, `ui`); data hooks in `hooks/`; and cross-cutting helpers in `shared/` (`api`, `auth`, `feedback`, `filters`, `format`, `forms`, `i18n`, `id`).

- Server state lives in TanStack Query; every request goes through `apiFetch`, and responses are parsed with the schemas from `packages/schemas`.
- Filters, period, search text, page, the table `sort` and `order`, the `expanded` link targets of Transactions, and the Performance `granularity` live in the URL search params, validated by the Zod schemas in `shared/filters/search.ts`. Each filter holds one or more ids as a comma-separated string (`accountId=a1,a2`); the API parses the same form in `filtersSchema` (`packages/schemas`), matches ids with OR inside a filter and AND across filters, and still accepts a single id. Each Performance ranking keeps its metric in local view state. Changing those params does not reset page scroll. The first search-text change pushes a history entry and later keystrokes replace it so Back skips partial queries; other filters and the period push so Back restores the previous view. A reload or a shared link restores the URL view, and filters of other screens link to it (a Performance ranking opens Transactions with the same effective period, compatible filters, and its selected ID). Manual transaction disclosure uses local state scoped to the current view and keeps the URL, page, selection, and scroll position. A single linked ID can use the locator when the URL omits the page. Comma-separated links open matching rows on the current page. Sidebar navigation between Performance, Transactions, and Inventory carries only `gameId`. A missing game filter includes the full catalog, and an explicit list remains restrictive even when the catalog changes. The Transactions list and locator accept the complete category ID set from Top categories, including a set larger than the manual selector limit.
- Money and quantities are rendered only through `components/values` (`Money`, `SignedAmount`, `Quantity`) so every amount follows the active locale (`R$ 1.234,56` or `$1,234.56`). Formatters in `shared/format` take the locale last; React uses `useFormat()`.
- The API stays English. The web maps each known error `code` to copy in `errors` and falls back to the server `message`. Validation messages follow the active locale at render.

## Data owners

- `catalog` writes games, accounts, servers, categories, assets.
- `customers` writes customers and, from the customer form, their community memberships (`CustomerCommunity`).
- `communities` writes communities and, from the community form, their memberships. Its summaries read transactions through each community's members; nothing there writes the ledger.
- `transactions` is the only writer of `Transaction`, `Stock`, and `TransactionMedia`. Deleting an account, server, or asset removes its empty stocks through the database (`ON DELETE CASCADE`); a transaction blocks the delete first. `shared/idempotency` is the only writer of `IdempotencyKey`. Creating a purchase may also insert a new asset or customer in the same ledger transaction so stock stays consistent. Photos are follow-up writes to the bucket after the ledger JSON commit.
- `performance`, `inventory`, the customer summary, and the community summary only read.

Every domain table carries `userId` and every query filters by it; another user's resource answers 404.

## Ledger

Lives in `modules/transactions/ledger/`. A pure `replay` function computes balances per stock; `writer.ts` locks and applies it. The `NULLS NOT DISTINCT` unique on stock is hand-written in the `transactions` migration. PostgreSQL enforces case-insensitive name uniqueness with expression indexes on `(userId, lower(name))` for games and `(gameId, lower(name))` for assets. Catalog writes and inline asset creation map a uniqueness violation to `409 DUPLICATE_NAME`.

- Stock identity: user, game, account (nullable), asset, server (nullable). Every asset, including one in the Currency category, may omit the server. Null keys are a distinct stock (`NULLS NOT DISTINCT`). `GET /api/inventory/balance` returns quantity and cost for that identity (omitted account/server is the null stock) and `stocks`, every stock of the asset with quantity above zero, in the same shape the Inventory list uses. With `occurredOn`, it also returns `quantityAtDate` from the last ledger entry in the selected pile at or before that minute, including earlier entries at the same minute.
- Order: `(occurredOn, sequence)`; `sequence` is registration order and breaks ties.
- Writes run in one interactive `prisma.$transaction` at `READ COMMITTED`: validate, resolve affected stocks, lock them with `SELECT ... FOR UPDATE` ordered by id, apply the change, replay from the earliest affected point, save derived fields. A sale always records the full quantity traded. The ledger consumes up to the quantity on hand and assigns zero cost to the excess. A purchase adds its full quantity and cost.
- Precision: `total` has 2 decimals; cost, cost of sale, and profit have 10 (`ROUND_HALF_EVEN`). Display rounds to 2 decimals.
- The Inventory read model projects one asset per ID and includes its game ID and name. It filters to stock piles with available units before aggregation, sums quantities and exact costs, and divides cost by total units for the displayed average. Inventory asset costs carry the ledger's 10 decimal places through the API so the web can add game subtotals before display rounding. Performance Top assets also carries game ID and name while ranking by asset ID.
- Ordering and bulk delete: `GET /api/transactions` sorts on the server (`sort`: `occurredOn`, `type`, `asset`, `game`, `account`, `server`, `customer`, `quantity`, `unitPrice`, `total`, `profit`; `order`: `asc` or `desc`), with `occurredOn desc, sequence desc` as the tiebreaker for non-date sorts and missing accounts, servers, customers, and profits last in both directions. Shared web URLs use the column’s natural direction when `order` is omitted, while direct API requests default to descending. The date sort uses the requested direction for both date and sequence. `GET /api/transactions/:id/location` uses the same SQL scope and ordering as the list, counts earlier matches in PostgreSQL, and returns `{ page }` or 404 when the linked row is outside the filtered history. `POST /api/transactions/bulk-delete` and `POST /api/customers/bulk-delete` take `{ ids }` (1 to 100 unique ids) and are all or nothing in one database transaction: any unknown or foreign id is 404, a transaction delete locks the affected stocks in id order and rebuilds each stock once from its earliest deleted position, and a customer delete refuses with `409 IN_USE` and `details.customerIds` when any has transactions.
- Duplicate protection: `POST /api/transactions` takes an `Idempotency-Key`; same key and body returns the stored response, a different body returns `422 IDEMPOTENCY_KEY_REUSED`. The Server migration renames the location fields in stored responses; its rollback script is `packages/database/prisma/rollback/rename-world-to-server.sql`.

Why recalculate on write: retroactive edits and deletes must update later balances and profits atomically, and the stock lock serializes concurrent writes to one stock while other stocks run in parallel.

## Auth

BetterAuth with email and password, argon2id hashing, an httpOnly cookie session (7 days), and the Prisma adapter. Its `account` model is renamed `AuthAccount` so `Account` stays the MMORPG account. A global `SessionGuard` protects every route except BetterAuth's. Writes also require a trusted `Origin` and `application/json` or `multipart/form-data` (CSRF).

The web app keeps the session in one TanStack Query entry (`["session"]`, fresh for 5 minutes) shared by the route guards and the sidebar, so page changes do not call `get-session`. It is only a client-side hint for which screen to show: the API validates the session on every request (no Better Auth `cookieCache`, so a revoked session stops working at once), and any 401 clears the cache and sends the person to sign-in with the page they were on.

## Rate limit

Two in-memory layers keyed by client IP: Better Auth `rateLimit` on `/api/auth/*` (tighter caps on sign-in, sign-up, and change-password), and Nest `ThrottlerGuard` on the rest of the controllers (before Origin and Session). `createApp` sets Express `trust proxy` to 1 so `req.ip` is the address Caddy forwarded. Nest 429 bodies are `{ code: "RATE_LIMITED", message: "Too many requests" }`; Better Auth keeps its own 429 body. The shared `testApp` turns both layers off so the integration suite does not share a counter.

## Contracts

All request and response shapes are Zod schemas in `packages/schemas`; the API validates with them and the web infers types from them. Money travels as decimal strings, quantities as safe integers (stored as `bigint`), period bounds as `YYYY-MM-DD`, and trade timestamps as `YYYY-MM-DDTHH:mm` (UTC, seconds zero). Shared limits (name and note length, phone format, password length, page size, photo types, size, and count) are constants in `packages/schemas`; the API, Better Auth, and the web forms read them from there.

## Key decisions

- **Modular monolith** with one repository per module for its queries, kept out of the services so they read as rules. One process keeps the ledger transactional, so the transaction client passes through the repository and the ledger helpers instead of hiding behind an interface.
- **Recalc-on-write ledger** over derived reads: balances are stored per transaction so listing and Performance queries stay cheap.
- **BetterAuth** over hand-rolled sessions: tested credential and session handling inside the same API.
- **Inventory as its own read module** over a Performance section: Inventory needs the per-account breakdown and its own filters, and Performance stays about periods.
- **Category icons stored as curated keys** (`CATEGORY_ICON_KEYS` in `packages/schemas`), not free text or uploads: the API rejects unknown keys and the web maps each key to a Lucide component.
- **A game is created with its three categories in one request** (`POST /api/games` with `name`), in a single database transaction. Item, Character, and Currency are ordinary categories of that game. A currency is an asset in the Currency category, not a field on the game.
- **Locale lives in the browser.** `shared/i18n` is the only place that decides it (`localStorage` key `naji.locale`, else `navigator.language`). The API stays English.
