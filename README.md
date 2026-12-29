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
  <img src="https://img.shields.io/badge/Redis-FF4438?logo=redis&logoColor=white" alt="Redis">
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
- Known games (Tibia, Old School RuneScape, RuneScape 3, Counter-Strike 2, and Albion Online) with real asset, service, and server names to pick from on the game page.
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

4. Optional: set the `GOOGLE_*` and `DISCORD_*` keys to real OAuth clients to try social sign-in. The redirect URIs are `http://localhost:5173/api/auth/callback/google` and `http://localhost:5173/api/auth/callback/discord`.

5. Start Postgres (dev and test databases), Redis, MinIO (S3 API on port 9000), and Mailpit (SMTP on 1025; the inbox with the confirmation and reset emails is at http://localhost:8025):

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

To suggest real game, asset, and server names, load the known games. This reads public sources and takes about a minute:

```bash
pnpm reference:load
```

## Architecture

- `apps/api`: NestJS API with auth, known games, catalog, customers, communities, transactions, performance, inventory, the MCP endpoint, and the change stream.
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

The API integration tests use the `naji_test` database from the same Postgres container, database 1 of the same Redis, which each run empties, and the `naji-test` MinIO bucket. Run `pnpm format` to format the code.

## Deploy

`compose.prod.yaml` runs Postgres, Redis, the migrations, the API, and Caddy, which serves the web app over HTTPS. The setup expects Cloudflare in front of the server, an S3 bucket, an SMTP provider, and OAuth clients for Google and Discord.

Requires a server with Docker, ports 80 and 443 open, and a domain on Cloudflare.

1. **Domain:** in Cloudflare, point the domain and its `www` subdomain to the server with the proxy on (orange cloud). Set SSL/TLS to Full (strict).

2. **Storage:** create a Cloudflare R2 bucket and an API token with Object Read & Write on it.

3. **Email:** add the domain in Resend and publish the DNS records it shows, plus a DMARC record (`v=DMARC1; p=none` at `_dmarc`). Once the domain is verified, create an API key.

4. **Social sign-in:** create an OAuth client for each provider and register its redirect URI:

   | Provider | Where                                 | Redirect URI                                 |
   | -------- | ------------------------------------- | -------------------------------------------- |
   | Google   | Google Cloud Console, Web application | `https://<domain>/api/auth/callback/google`  |
   | Discord  | Developer Portal, OAuth2              | `https://<domain>/api/auth/callback/discord` |

5. **Configuration:** clone the repository on the server and create `.env` at its root:

   ```bash
   DOMAIN=example.com
   POSTGRES_PASSWORD=<password>
   BETTER_AUTH_SECRET=<secret>

   S3_ENDPOINT=https://<account id>.r2.cloudflarestorage.com
   S3_REGION=auto
   S3_BUCKET=<bucket>
   S3_ACCESS_KEY_ID=<access key id>
   S3_SECRET_ACCESS_KEY=<secret access key>

   SMTP_HOST=smtp.resend.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=resend
   SMTP_PASSWORD=<resend api key>
   MAIL_FROM=Naji <no-reply@example.com>

   GOOGLE_CLIENT_ID=<client id>
   GOOGLE_CLIENT_SECRET=<client secret>
   DISCORD_CLIENT_ID=<client id>
   DISCORD_CLIENT_SECRET=<client secret>
   ```

   Generate `POSTGRES_PASSWORD` and `BETTER_AUTH_SECRET` separately with `openssl rand -hex 32`.

   Each user can store 1 GiB of attachments. To change it, set `ATTACHMENT_STORAGE_LIMIT_MB`.

6. **Start:** build and start the stack:

   ```bash
   docker compose -f compose.prod.yaml up -d --build
   ```

7. **Known games:** load the names Naji suggests, now and whenever you want to refresh them. Add `--dry-run` to see the changes without writing:

   ```bash
   docker compose -f compose.prod.yaml run --rm --build reference-load
   ```

8. **Monitoring:** point an uptime monitor at `https://<domain>/api/health`. It answers 200 while the API, Postgres, and Redis respond, and an error status otherwise.

To use AWS S3 instead of R2, omit `S3_ENDPOINT` and set `S3_REGION` to the bucket's region. Any other SMTP provider works with its own `SMTP_*` values.

To update, run `git pull` and repeat step 6. Migrations run before the API starts.

## Docs

- [Architecture](ARCHITECTURE.md): modules, boundaries, the ledger, and auth.
- [Product](PRODUCT.md): vocabulary and business rules.
- [Design](DESIGN.md): visual identity, components, and the UI checks.

## Sources

The names of the known games come from public sources:

- [TibiaData](https://tibiadata.com/) and [TibiaWiki](https://tibia.fandom.com/)
- [Old School RuneScape Wiki](https://oldschool.runescape.wiki/) and [RuneScape Wiki](https://runescape.wiki/)
- [CSGO-API](https://github.com/ByMykel/CSGO-API)
- [ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps) (Albion Online)

Naji is an independent project, not affiliated with or endorsed by any game publisher or data provider. Trademarks and game content belong to their owners.

## License

The code is under the [MIT License](LICENSE). The Naji name and logo are not part of it.
