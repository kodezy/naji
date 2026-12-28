FROM node:26-slim AS base

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

RUN npm install -g pnpm@12.26.0

WORKDIR /app

FROM base AS build

COPY . .

RUN pnpm install --frozen-lockfile
RUN pnpm build --filter=!web
RUN pnpm --filter api deploy --legacy --prod /deploy/api

FROM base AS migrate

COPY --from=build /app /app

WORKDIR /app/packages/database

USER node

CMD ["node", "node_modules/prisma/build/index.js", "migrate", "deploy"]

FROM node:26-slim AS api

ENV NODE_ENV=production

WORKDIR /app

COPY --from=build /deploy/api .

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]

FROM build AS web-build

ARG DOMAIN

RUN pnpm build --filter=web

FROM caddy:2-alpine AS web

COPY --from=web-build /app/apps/web/dist /srv
COPY docker/caddy/Caddyfile /etc/caddy/Caddyfile
