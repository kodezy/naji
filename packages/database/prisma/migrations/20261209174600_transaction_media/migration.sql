-- CreateTable
CREATE TABLE "transactionMedia" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transactionMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "transactionMedia_userId_idx" ON "transactionMedia"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "transactionMedia_transactionId_position_key" ON "transactionMedia"("transactionId", "position");

-- AddForeignKey
ALTER TABLE "transactionMedia" ADD CONSTRAINT "transactionMedia_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactionMedia" ADD CONSTRAINT "transactionMedia_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
