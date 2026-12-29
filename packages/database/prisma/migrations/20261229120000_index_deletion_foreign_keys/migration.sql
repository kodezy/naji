-- CreateIndex
CREATE INDEX "stock_assetId_idx" ON "stock"("assetId");

-- CreateIndex
CREATE INDEX "stock_serverId_idx" ON "stock"("serverId");

-- CreateIndex
CREATE INDEX "transaction_gameId_idx" ON "transaction"("gameId");

-- CreateIndex
CREATE INDEX "transaction_assetId_idx" ON "transaction"("assetId");

-- CreateIndex
CREATE INDEX "transaction_accountId_idx" ON "transaction"("accountId");

-- CreateIndex
CREATE INDEX "transaction_serverId_idx" ON "transaction"("serverId");

-- CreateIndex
CREATE INDEX "transaction_customerId_idx" ON "transaction"("customerId");
