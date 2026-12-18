BEGIN;

CREATE TABLE "service" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "serviceTypeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "service_name_not_blank" CHECK (btrim("name") <> '')
);

CREATE UNIQUE INDEX "service_gameId_name_key" ON "service"("gameId", (lower("name")));

CREATE INDEX "service_userId_idx" ON "service"("userId");

CREATE INDEX "service_serviceTypeId_idx" ON "service"("serviceTypeId");

ALTER TABLE "service" ADD CONSTRAINT "service_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "service" ADD CONSTRAINT "service_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "service" ADD CONSTRAINT "service_serviceTypeId_fkey" FOREIGN KEY ("serviceTypeId") REFERENCES "serviceType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "service" ("id", "userId", "gameId", "serviceTypeId", "name", "createdAt", "updatedAt")
SELECT DISTINCT ON (t."gameId", lower(d."name"))
    gen_random_uuid(), d."userId", t."gameId", d."serviceTypeId", d."name", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "serviceDetail" d
JOIN "serviceType" t ON t."id" = d."serviceTypeId"
ORDER BY t."gameId", lower(d."name"), d."createdAt";

ALTER TABLE "serviceDetail" ADD COLUMN "serviceId" TEXT;

UPDATE "serviceDetail" d
SET "serviceId" = s."id"
FROM "serviceType" t, "service" s
WHERE t."id" = d."serviceTypeId" AND s."gameId" = t."gameId" AND lower(s."name") = lower(d."name");

SET CONSTRAINTS ALL IMMEDIATE;

ALTER TABLE "serviceDetail" ALTER COLUMN "serviceId" SET NOT NULL;

ALTER TABLE "serviceDetail" DROP CONSTRAINT "serviceDetail_name_not_blank";

ALTER TABLE "serviceDetail" DROP COLUMN "serviceTypeId", DROP COLUMN "name";

CREATE INDEX "serviceDetail_serviceId_idx" ON "serviceDetail"("serviceId");

ALTER TABLE "serviceDetail" ADD CONSTRAINT "serviceDetail_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION "service_transaction_consistent"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    target_id text;
    parent record;
    detail record;
    catalog_service record;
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

    SELECT "userId", "serviceId", "status", "startedAt", "completedAt" INTO detail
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

    SELECT "userId", "gameId" INTO catalog_service FROM "service" WHERE "id" = detail."serviceId";

    IF detail."userId" <> parent."userId" OR catalog_service."userId" <> parent."userId" OR catalog_service."gameId" <> parent."gameId" THEN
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

COMMIT;
