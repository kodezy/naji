# AGENTS.md

Repository map for coding agents. Naji is operations management for virtual economies: it tracks item, character, and currency trades and services, with stock, average acquisition cost, and realized profit. Code and tests are the source of current behavior; the docs keep promises, boundaries, and reasons.

## How to work here

Read the code and tests of the area before changing it. Open a doc only when the task touches its subject.

Code: `apps/api` (NestJS API), `apps/web` (React SPA), `apps/video` (Remotion source of the landing tour), `packages/schemas` (Zod contracts), `packages/database` (Prisma schema and client). Placement and boundaries: [ARCHITECTURE.md](ARCHITECTURE.md).

## Commands

- Bootstrap: `pnpm install`, copy `.env.example` to `.env`, `docker compose up -d` (Postgres for dev and test databases, Redis on 6379, MinIO S3 API on 9000).
- Dev: `pnpm dev` (API on 3000, web on 5173; Vite proxies `/api` to the API).
- Validate: `pnpm lint && pnpm typecheck && pnpm test` (API integration tests need Postgres, Redis, and MinIO; `S3_BUCKET_TEST` is `naji-test`, and each run empties `REDIS_URL_TEST`).
- Also: `pnpm build`, `pnpm format`, `pnpm db:seed` (demo account with data; development only).
- Known games: `pnpm reference:load [game...]` loads their names into the database from the public sources; `--dry-run` writes nothing. Tests never call the sources.
- Landing tour video (run in `apps/video`, which has its own `pnpm install`): `pnpm studio`, `pnpm typecheck`, and `pnpm render`, which overwrites the files the landing page serves.
- Database (run in `packages/database`): `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:deploy`.

CI runs the same checks in `.github/workflows/ci.yml`.

## Easy to forget

- **Style:** Biome line width is 120 (`pnpm lint`). No comments in code; one blank line between logical blocks.
- **Placement:** read [ARCHITECTURE.md](ARCHITECTURE.md) before adding a module, file, or contract. No loose files in `src/` except `main.ts` and `main.tsx`.
- **ESM:** the repo is ESM (`"type": "module"`); relative imports and Node rules follow it.
- **Contracts live only in `packages/schemas`.** Money is a decimal string, quantities are safe integers, period bounds are `YYYY-MM-DD`, and trade timestamps are `YYYY-MM-DDTHH:mm`. Zod schemas are the DTOs; mappers never return Prisma rows.
- **Isolation by `userId`:** every query filters by it, and another user's resource returns 404.
- **Only the load command writes reference tables**, and Performance, Inventory, and the ledger never read them.
- **Only `transactions` writes inventory** (`Transaction`, `Stock`, `TransactionMedia`); Performance and customer summaries only read. `IdempotencyKey` is written only by `shared/idempotency`, which any write endpoint can wrap itself in.
- **Money is shown as `R$ 1.234,56` or `$1,234.56`**, following the selected language. Stored values are plain decimal strings with no currency.
- **English for the repo, two languages for the product:** code, docs, and commits are in English; the product interface has Portuguese (Brazil) and English (United States).
- **Latest stable versions** for new dependencies.
- **Never commit** `docs/MMORPG_TRADING_PRD.md`, `docs/superpowers/`, `.impeccable/`, `.env`, `.claude/settings.local.json`, or screenshots (git-ignored; do not force-add).
- **`DESIGN.md` and `PRODUCT.md` win over any personal tool** (Superpowers, Impeccable, or similar). Specs, plans, and the PRD are never committed.

## Documents

- [ARCHITECTURE.md](ARCHITECTURE.md): modules, boundaries, data owners, dependency direction, ledger and auth design, key decisions.
- [PRODUCT.md](PRODUCT.md): what Naji promises, the vocabulary, the business rules, the resolved open points.
- [DESIGN.md](DESIGN.md): visual identity, accent rules, tokens, components, layout patterns, charts, motion, and the UI definition of done. All UI work reads it first.

**When to update:** a doc changes when what it states changes: a promise, a boundary, a contract, or the reason for a decision. Refactors and new tests do not need a doc change. If a task contradicts `PRODUCT.md`, ask first.

## Definition of done

- Behavior matches the task and `PRODUCT.md`; no unrelated edits or dead code.
- `pnpm lint && pnpm typecheck && pnpm test` pass before each commit; on a PR, CI is green.
- Each commit is one cohesive change that includes its tests.
- A change to something visible or to an interaction is checked in the browser (Playwright) when the app runs; when it cannot be checked, say why.

## Local instructions

- Follow your host's instruction precedence; the user's message in the session always wins.
- Commit only when asked. Do not push unless asked.
- Implementation work goes in a worktree at `.worktrees/<branch>`: copy `.env` and run `pnpm install`. If another dev server runs, change `WEB_PORT` and `API_PORT`, and move `BETTER_AUTH_URL` and `TRUSTED_ORIGINS` to the new web port. Worktrees share the `naji_test` database, the test Redis database, and the `naji-test` MinIO bucket, so do not run `pnpm test` in two at once. Questions, reviews, and trivial edits stay in the current tree.
