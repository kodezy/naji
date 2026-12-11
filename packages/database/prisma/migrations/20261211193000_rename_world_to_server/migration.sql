BEGIN;

ALTER TABLE "world" RENAME TO "server";
ALTER TABLE "stock" RENAME COLUMN "worldId" TO "serverId";
ALTER TABLE "transaction" RENAME COLUMN "worldId" TO "serverId";

ALTER TABLE "server" RENAME CONSTRAINT "world_pkey" TO "server_pkey";
ALTER TABLE "server" RENAME CONSTRAINT "world_userId_fkey" TO "server_userId_fkey";
ALTER TABLE "server" RENAME CONSTRAINT "world_gameId_fkey" TO "server_gameId_fkey";
ALTER TABLE "stock" RENAME CONSTRAINT "stock_worldId_fkey" TO "stock_serverId_fkey";
ALTER TABLE "transaction" RENAME CONSTRAINT "transaction_worldId_fkey" TO "transaction_serverId_fkey";

ALTER INDEX "world_userId_idx" RENAME TO "server_userId_idx";
ALTER INDEX "world_gameId_name_key" RENAME TO "server_gameId_name_key";
ALTER INDEX "stock_accountId_assetId_worldId_key" RENAME TO "stock_accountId_assetId_serverId_key";

UPDATE "idempotencyKey"
SET "response" = ("response" - 'worldId' - 'world')
    || CASE WHEN "response" ? 'worldId' THEN jsonb_build_object('serverId', "response" -> 'worldId') ELSE '{}'::jsonb END
    || CASE WHEN "response" ? 'world' THEN jsonb_build_object('server', "response" -> 'world') ELSE '{}'::jsonb END
WHERE jsonb_typeof("response") = 'object' AND "response" ?| ARRAY['worldId', 'world'];

COMMIT;
