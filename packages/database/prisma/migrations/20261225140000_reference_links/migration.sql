-- AlterTable
ALTER TABLE "asset" ADD COLUMN     "referenceId" TEXT;

-- AlterTable
ALTER TABLE "category" ADD COLUMN     "referenceId" TEXT;

-- AlterTable
ALTER TABLE "game" ADD COLUMN     "referenceId" TEXT;

-- AlterTable
ALTER TABLE "server" ADD COLUMN     "referenceId" TEXT;

-- AlterTable
ALTER TABLE "service" ADD COLUMN     "referenceId" TEXT;

-- AlterTable
ALTER TABLE "serviceType" ADD COLUMN     "referenceId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "asset_gameId_referenceId_key" ON "asset"("gameId", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "category_gameId_referenceId_key" ON "category"("gameId", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "server_gameId_referenceId_key" ON "server"("gameId", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "service_gameId_referenceId_key" ON "service"("gameId", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "serviceType_gameId_referenceId_key" ON "serviceType"("gameId", "referenceId");

-- AddForeignKey
ALTER TABLE "game" ADD CONSTRAINT "game_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "referenceGame"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "server" ADD CONSTRAINT "server_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "referenceServer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "referenceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset" ADD CONSTRAINT "asset_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "referenceItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "serviceType" ADD CONSTRAINT "serviceType_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "referenceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service" ADD CONSTRAINT "service_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "referenceService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
