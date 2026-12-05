-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('BUY', 'SELL');

-- CreateTable
CREATE TABLE "stock" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "worldId" TEXT,
    "quantity" BIGINT NOT NULL DEFAULT 0,
    "cost" DECIMAL(28,10) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction" (
    "id" TEXT NOT NULL,
    "sequence" BIGSERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "stockId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "worldId" TEXT,
    "customerId" TEXT,
    "type" "TransactionType" NOT NULL,
    "quantity" BIGINT NOT NULL,
    "total" DECIMAL(14,2) NOT NULL,
    "occurredOn" DATE NOT NULL,
    "description" TEXT,
    "costOfSale" DECIMAL(28,10),
    "profit" DECIMAL(28,10),
    "balanceQuantity" BIGINT NOT NULL,
    "balanceCost" DECIMAL(28,10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_userId_idx" ON "stock"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_accountId_assetId_worldId_key" ON "stock"("accountId", "assetId", "worldId") NULLS NOT DISTINCT;

-- CreateIndex
CREATE UNIQUE INDEX "transaction_sequence_key" ON "transaction"("sequence");

-- CreateIndex
CREATE INDEX "transaction_stockId_occurredOn_sequence_idx" ON "transaction"("stockId", "occurredOn", "sequence");

-- CreateIndex
CREATE INDEX "transaction_userId_occurredOn_idx" ON "transaction"("userId", "occurredOn");

-- CreateIndex
CREATE INDEX "transaction_userId_customerId_idx" ON "transaction"("userId", "customerId");

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "world"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_stockId_fkey" FOREIGN KEY ("stockId") REFERENCES "stock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "world"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "stock" ADD CONSTRAINT "stock_quantity_nonnegative" CHECK ("quantity" >= 0);

ALTER TABLE "transaction" ADD CONSTRAINT "transaction_quantity_positive" CHECK ("quantity" > 0);

ALTER TABLE "transaction" ADD CONSTRAINT "transaction_total_positive" CHECK ("total" > 0);
