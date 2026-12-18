UPDATE "serviceDetail" sd
SET "name" = st."name"
FROM "serviceType" st
WHERE st."id" = sd."serviceTypeId" AND sd."name" IS NULL;

ALTER TABLE "serviceDetail" ALTER COLUMN "name" SET NOT NULL;

ALTER TABLE "serviceDetail" ADD CONSTRAINT "serviceDetail_name_not_blank" CHECK (btrim("name") <> '');
