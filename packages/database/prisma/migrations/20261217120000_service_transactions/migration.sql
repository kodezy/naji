BEGIN;

CREATE TYPE "RecordKind" AS ENUM ('ASSET', 'SERVICE');

CREATE TYPE "ServiceStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'CANCELED');

CREATE TYPE "ServicePricing" AS ENUM ('FIXED', 'HOURLY');

ALTER TABLE "transaction" ADD COLUMN "recordKind" "RecordKind" NOT NULL DEFAULT 'ASSET',
ALTER COLUMN "stockId" DROP NOT NULL,
ALTER COLUMN "assetId" DROP NOT NULL,
ALTER COLUMN "type" DROP NOT NULL,
ALTER COLUMN "quantity" DROP NOT NULL,
ALTER COLUMN "total" DROP NOT NULL,
ALTER COLUMN "balanceQuantity" DROP NOT NULL,
ALTER COLUMN "balanceCost" DROP NOT NULL;

ALTER TABLE "transaction" ADD CONSTRAINT "transaction_asset_fields" CHECK (
    "recordKind" <> 'ASSET' OR (
        "stockId" IS NOT NULL
        AND "assetId" IS NOT NULL
        AND "type" IS NOT NULL
        AND "quantity" IS NOT NULL
        AND "total" IS NOT NULL
        AND "balanceQuantity" IS NOT NULL
        AND "balanceCost" IS NOT NULL
    )
);

ALTER TABLE "transaction" ADD CONSTRAINT "transaction_service_fields" CHECK (
    "recordKind" <> 'SERVICE' OR (
        "stockId" IS NULL
        AND "assetId" IS NULL
        AND "type" IS NULL
        AND "quantity" IS NULL
        AND "balanceQuantity" IS NULL
        AND "balanceCost" IS NULL
        AND "costOfSale" IS NULL
    )
);

ALTER TABLE "transactionMedia" ADD COLUMN "filename" TEXT,
ADD COLUMN "mediaType" TEXT,
ADD COLUMN "byteSize" INTEGER,
ADD COLUMN "uploadOperationId" TEXT;

CREATE UNIQUE INDEX "transactionMedia_transactionId_uploadOperationId_key" ON "transactionMedia"("transactionId", "uploadOperationId");

CREATE TABLE "serviceType" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "serviceType_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "serviceType_userId_idx" ON "serviceType"("userId");

CREATE UNIQUE INDEX "serviceType_gameId_name_key" ON "serviceType"("gameId", (lower("name")));

ALTER TABLE "serviceType" ADD CONSTRAINT "serviceType_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "serviceType" ADD CONSTRAINT "serviceType_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "serviceType" ("id", "userId", "gameId", "name", "createdAt", "updatedAt")
SELECT gen_random_uuid(), g."userId", g."id", d."name", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "game" g
CROSS JOIN (VALUES ('Hunt'), ('Quest')) AS d("name")
ON CONFLICT DO NOTHING;

CREATE TABLE "serviceDetail" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "serviceTypeId" TEXT NOT NULL,
    "status" "ServiceStatus" NOT NULL,
    "pricing" "ServicePricing" NOT NULL,
    "price" DECIMAL(14,2) NOT NULL,
    "billableMinutes" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "serviceDetail_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "serviceDetail_price_positive" CHECK ("price" > 0),
    CONSTRAINT "serviceDetail_billable_minutes_positive" CHECK ("billableMinutes" IS NULL OR "billableMinutes" > 0),
    CONSTRAINT "serviceDetail_completed_at_status" CHECK (("completedAt" IS NOT NULL) = ("status" = 'COMPLETED')),
    CONSTRAINT "serviceDetail_completed_after_start" CHECK ("completedAt" IS NULL OR "completedAt" >= "startedAt")
);

CREATE UNIQUE INDEX "serviceDetail_transactionId_key" ON "serviceDetail"("transactionId");

CREATE INDEX "serviceDetail_userId_idx" ON "serviceDetail"("userId");

CREATE INDEX "serviceDetail_serviceTypeId_idx" ON "serviceDetail"("serviceTypeId");

ALTER TABLE "serviceDetail" ADD CONSTRAINT "serviceDetail_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "serviceDetail" ADD CONSTRAINT "serviceDetail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "serviceDetail" ADD CONSTRAINT "serviceDetail_serviceTypeId_fkey" FOREIGN KEY ("serviceTypeId") REFERENCES "serviceType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION "service_transaction_consistent"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    target_id text;
    parent record;
    detail record;
    service_type record;
BEGIN
    IF TG_TABLE_NAME = 'transaction' THEN
        target_id := NEW."id";
    ELSIF TG_OP = 'DELETE' THEN
        target_id := OLD."transactionId";
    ELSE
        target_id := NEW."transactionId";
    END IF;

    SELECT "userId", "gameId", "recordKind", "occurredOn", "total", "profit" INTO parent
    FROM "transaction"
    WHERE "id" = target_id;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT "userId", "serviceTypeId", "status", "startedAt", "completedAt" INTO detail
    FROM "serviceDetail"
    WHERE "transactionId" = target_id;

    IF parent."recordKind" = 'ASSET' THEN
        IF FOUND THEN
            RAISE EXCEPTION 'Asset transaction % cannot have service details', target_id USING ERRCODE = 'check_violation';
        END IF;

        RETURN NULL;
    END IF;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Service transaction % requires service details', target_id USING ERRCODE = 'check_violation';
    END IF;

    SELECT "userId", "gameId" INTO service_type FROM "serviceType" WHERE "id" = detail."serviceTypeId";

    IF detail."userId" <> parent."userId" OR service_type."userId" <> parent."userId" OR service_type."gameId" <> parent."gameId" THEN
        RAISE EXCEPTION 'Service transaction % must use its owner and game', target_id USING ERRCODE = 'check_violation';
    END IF;

    IF parent."occurredOn" <> COALESCE(detail."completedAt", detail."startedAt") THEN
        RAISE EXCEPTION 'Service transaction % must occur on its effective date', target_id USING ERRCODE = 'check_violation';
    END IF;

    IF detail."status" = 'COMPLETED' THEN
        IF parent."total" IS NULL OR parent."total" <= 0 OR parent."profit" IS DISTINCT FROM parent."total" THEN
            RAISE EXCEPTION 'Completed service % must recognize its total as profit', target_id USING ERRCODE = 'check_violation';
        END IF;
    ELSIF parent."total" IS NOT NULL OR parent."profit" IS NOT NULL THEN
        RAISE EXCEPTION 'Unfinished service % cannot recognize amounts', target_id USING ERRCODE = 'check_violation';
    END IF;

    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "transaction_service_inserted"
AFTER INSERT ON "transaction"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
WHEN (NEW."recordKind" = 'SERVICE')
EXECUTE FUNCTION "service_transaction_consistent"();

CREATE CONSTRAINT TRIGGER "transaction_service_updated"
AFTER UPDATE ON "transaction"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
WHEN (NEW."recordKind" = 'SERVICE' OR OLD."recordKind" = 'SERVICE')
EXECUTE FUNCTION "service_transaction_consistent"();

CREATE CONSTRAINT TRIGGER "serviceDetail_consistent"
AFTER INSERT OR UPDATE OR DELETE ON "serviceDetail"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "service_transaction_consistent"();

COMMIT;
