-- AlterTable
ALTER TABLE "stock" ALTER COLUMN "accountId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "transaction" ALTER COLUMN "accountId" DROP NOT NULL;

DROP INDEX "stock_accountId_assetId_worldId_key";

CREATE UNIQUE INDEX "stock_accountId_assetId_worldId_key" ON "stock"("accountId", "assetId", "worldId") NULLS NOT DISTINCT;
