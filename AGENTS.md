# AGENTS.md

Repository map for coding agents. Naji tracks MMORPG item, character, and currency trades: stock, average acquisition cost, and realized profit in BRL. Code and tests are the source of current behavior; the docs keep promises, boundaries, and reasons.

## How to work here

Read the code and tests of the area before changing it. Open a doc only when the task touches its subject.

Code: `apps/api` (NestJS API), `apps/web` (React SPA), `packages/schemas` (Zod contracts), `packages/database` (Prisma schema and client). Placement and boundaries: [ARCHITECTURE.md](ARCHITECTURE.md).

## Commands

- Bootstrap: `pnpm install`, copy `.env.example` to `.env`, `docker compose up -d` (Postgres for dev and test databases).
- Dev: `pnpm dev` (API on 3000, web on 5173; Vite proxies `/api` to the API).
- Validate: `pnpm lint && pnpm typecheck && pnpm test` (API integration tests need the Postgres container).
- Also: `pnpm build`, `pnpm format`, `pnpm db:seed` (demo account with data; development only).
- Database (run in `packages/database`): `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:deploy`.

CI runs the same checks in `.github/workflows/ci.yml`.

## Easy to forget

- **Style:** use the `code-style` skill on every file you write or edit. Biome line width is 120 (`pnpm lint`). No comments in code; one blank line between logical blocks.
- **Placement:** use the `code-architect` skill before adding a module, file, or contract. No loose files in `src/` except `main.ts` and `main.tsx`.
- **ESM:** the repo is ESM (`"type": "module"`); relative imports and Node rules follow it.
- **Contracts live only in `packages/schemas`.** Money is a decimal string, quantities are safe integers, dates are `YYYY-MM-DD`. Zod schemas are the DTOs; mappers never return Prisma rows.
- **Isolation by `userId`:** every query filters by it, and another user's resource returns 404.
- **Only `transactions` writes inventory** (`Transaction`, `Stock`, `IdempotencyKey`); the dashboard and customer summaries only read.
- **Money is shown as `R$ 1.234,56`.**
- **Everything is in English:** code, UI, docs, commits.
- **Latest stable versions** for new dependencies.
- **Never commit** `docs/MMORPG_TRADING_PRD.md`, `docs/superpowers/`, `.impeccable/`, `.env`, `.claude/settings.local.json`, or screenshots (git-ignored; do not force-add).
- **`DESIGN.md` and `PRODUCT.md` win over any personal tool** (Superpowers, Impeccable, or similar). Specs, plans, and the PRD are never committed.

## Documents

- [ARCHITECTURE.md](ARCHITECTURE.md): modules, boundaries, data owners, dependency direction, ledger and auth design, key decisions.
- [PRODUCT.md](PRODUCT.md): what Naji promises, the vocabulary, the business rules, the resolved open points.
- [DESIGN.md](DESIGN.md): visual identity, accent rules, tokens, components, layout patterns, charts, motion, and the UI definition of done. All UI work reads it first.

**When to update:** a doc changes when what it states changes: a promise, a boundary, a contract, or the reason for a decision. Refactors and new tests do not need a doc change. If a task contradicts `PRODUCT.md`, ask first.

## Project skills

Installed in `.claude/skills/` (mirrored in `.agents/skills/` and `.cursor/skills/`, pinned by `.brantz-lock.json`, all committed):

- `code-style`: every file written or edited.
- `code-architect`: new modules, file placement, contracts, dependency direction.
- `git-commit`: every commit.
- `agent-map`: changes to `AGENTS.md` or `ARCHITECTURE.md`.
- `write-readme`: the README, written last.

## Definition of done

- Behavior matches the task and `PRODUCT.md`; no unrelated edits or dead code.
- `pnpm lint && pnpm typecheck && pnpm test` pass before each commit; on a PR, CI is green.
- Each commit is one cohesive change that includes its tests.
- A change to something visible or to an interaction is checked in the browser with `integrity-review` (Playwright) when the app runs; when it cannot be checked, say why.

## Local instructions

- Follow your host's instruction precedence; the user's message in the session always wins.
- Commit only when asked, following `git-commit`. Do not push unless asked.
- Implementation work goes in a worktree at `.worktrees/<branch>`: copy `.env` and run `pnpm install`. If another dev server runs, change `WEB_PORT` and `API_PORT`, and move `BETTER_AUTH_URL` and `TRUSTED_ORIGINS` to the new web port. Worktrees share the `naji_test` database, so do not run `pnpm test` in two at once. Questions, reviews, and trivial edits stay in the current tree.
