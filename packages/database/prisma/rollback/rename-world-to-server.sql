BEGIN;

ALTER TABLE "server" RENAME TO "world";
ALTER TABLE "stock" RENAME COLUMN "serverId" TO "worldId";
ALTER TABLE "transaction" RENAME COLUMN "serverId" TO "worldId";

ALTER TABLE "world" RENAME CONSTRAINT "server_pkey" TO "world_pkey";
ALTER TABLE "world" RENAME CONSTRAINT "server_userId_fkey" TO "world_userId_fkey";
ALTER TABLE "world" RENAME CONSTRAINT "server_gameId_fkey" TO "world_gameId_fkey";
ALTER TABLE "stock" RENAME CONSTRAINT "stock_serverId_fkey" TO "stock_worldId_fkey";
ALTER TABLE "transaction" RENAME CONSTRAINT "transaction_serverId_fkey" TO "transaction_worldId_fkey";

ALTER INDEX "server_userId_idx" RENAME TO "world_userId_idx";
ALTER INDEX "server_gameId_name_key" RENAME TO "world_gameId_name_key";
ALTER INDEX "stock_accountId_assetId_serverId_key" RENAME TO "stock_accountId_assetId_worldId_key";

UPDATE "idempotencyKey"
SET "response" = ("response" - 'serverId' - 'server')
    || CASE WHEN "response" ? 'serverId' THEN jsonb_build_object('worldId', "response" -> 'serverId') ELSE '{}'::jsonb END
    || CASE WHEN "response" ? 'server' THEN jsonb_build_object('world', "response" -> 'server') ELSE '{}'::jsonb END
WHERE jsonb_typeof("response") = 'object' AND "response" ?| ARRAY['serverId', 'server'];

COMMIT;
