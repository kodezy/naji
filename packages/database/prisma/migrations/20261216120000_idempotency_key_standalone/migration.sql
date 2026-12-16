-- DropForeignKey
ALTER TABLE "idempotencyKey" DROP CONSTRAINT "idempotencyKey_transactionId_fkey";

-- AlterTable
ALTER TABLE "idempotencyKey" DROP COLUMN "transactionId";
