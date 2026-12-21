ALTER TABLE "transaction" DROP CONSTRAINT "transaction_customerId_fkey",
  ADD CONSTRAINT "transaction_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
