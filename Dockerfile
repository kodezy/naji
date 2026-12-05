FROM node:26-slim AS base

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

RUN npm install -g pnpm@12.26.0

WORKDIR /app

FROM base AS build

COPY . .

RUN pnpm install --frozen-lockfile
RUN pnpm --filter @naji/database db:generate
RUN pnpm build

FROM base AS api

ENV NODE_ENV=production

COPY --from=build /app /app

WORKDIR /app/apps/api

EXPOSE 3000

CMD ["node", "dist/main.js"]

FROM caddy:2-alpine AS web

COPY --from=build /app/apps/web/dist /srv
COPY deploy/Caddyfile /etc/caddy/Caddyfile
