BEGIN;

ALTER TABLE "serviceType" RENAME TO "serviceCategory";
ALTER TABLE "service" RENAME COLUMN "serviceTypeId" TO "serviceCategoryId";

ALTER TABLE "serviceCategory" RENAME CONSTRAINT "serviceType_pkey" TO "serviceCategory_pkey";
ALTER TABLE "serviceCategory" RENAME CONSTRAINT "serviceType_userId_fkey" TO "serviceCategory_userId_fkey";
ALTER TABLE "serviceCategory" RENAME CONSTRAINT "serviceType_gameId_fkey" TO "serviceCategory_gameId_fkey";
ALTER TABLE "serviceCategory" RENAME CONSTRAINT "serviceType_referenceId_fkey" TO "serviceCategory_referenceId_fkey";
ALTER TABLE "service" RENAME CONSTRAINT "service_serviceTypeId_fkey" TO "service_serviceCategoryId_fkey";

ALTER INDEX "serviceType_userId_idx" RENAME TO "serviceCategory_userId_idx";
ALTER INDEX "serviceType_gameId_name_key" RENAME TO "serviceCategory_gameId_name_key";
ALTER INDEX "serviceType_gameId_referenceId_key" RENAME TO "serviceCategory_gameId_referenceId_key";
ALTER INDEX "service_serviceTypeId_idx" RENAME TO "service_serviceCategoryId_idx";

UPDATE "idempotencyKey"
SET "response" = ("response" - 'serviceTypeId' - 'serviceType')
    || CASE WHEN "response" ? 'serviceTypeId' THEN jsonb_build_object('serviceCategoryId', "response" -> 'serviceTypeId') ELSE '{}'::jsonb END
    || CASE WHEN "response" ? 'serviceType' THEN jsonb_build_object('serviceCategory', "response" -> 'serviceType') ELSE '{}'::jsonb END
WHERE jsonb_typeof("response") = 'object' AND "response" ?| ARRAY['serviceTypeId', 'serviceType'];

COMMIT;
