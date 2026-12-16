-- DropForeignKey
ALTER TABLE "stock" DROP CONSTRAINT "stock_accountId_fkey";

-- DropForeignKey
ALTER TABLE "stock" DROP CONSTRAINT "stock_assetId_fkey";

-- DropForeignKey
ALTER TABLE "stock" DROP CONSTRAINT "stock_serverId_fkey";

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
