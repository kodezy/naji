BEGIN;

ALTER TABLE "serviceCategory" RENAME TO "serviceType";
ALTER TABLE "service" RENAME COLUMN "serviceCategoryId" TO "serviceTypeId";

ALTER TABLE "serviceType" RENAME CONSTRAINT "serviceCategory_pkey" TO "serviceType_pkey";
ALTER TABLE "serviceType" RENAME CONSTRAINT "serviceCategory_userId_fkey" TO "serviceType_userId_fkey";
ALTER TABLE "serviceType" RENAME CONSTRAINT "serviceCategory_gameId_fkey" TO "serviceType_gameId_fkey";
ALTER TABLE "serviceType" RENAME CONSTRAINT "serviceCategory_referenceId_fkey" TO "serviceType_referenceId_fkey";
ALTER TABLE "service" RENAME CONSTRAINT "service_serviceCategoryId_fkey" TO "service_serviceTypeId_fkey";

ALTER INDEX "serviceCategory_userId_idx" RENAME TO "serviceType_userId_idx";
ALTER INDEX "serviceCategory_gameId_name_key" RENAME TO "serviceType_gameId_name_key";
ALTER INDEX "serviceCategory_gameId_referenceId_key" RENAME TO "serviceType_gameId_referenceId_key";
ALTER INDEX "service_serviceCategoryId_idx" RENAME TO "service_serviceTypeId_idx";

UPDATE "idempotencyKey"
SET "response" = ("response" - 'serviceCategoryId' - 'serviceCategory')
    || CASE WHEN "response" ? 'serviceCategoryId' THEN jsonb_build_object('serviceTypeId', "response" -> 'serviceCategoryId') ELSE '{}'::jsonb END
    || CASE WHEN "response" ? 'serviceCategory' THEN jsonb_build_object('serviceType', "response" -> 'serviceCategory') ELSE '{}'::jsonb END
WHERE jsonb_typeof("response") = 'object' AND "response" ?| ARRAY['serviceCategoryId', 'serviceCategory'];

COMMIT;
