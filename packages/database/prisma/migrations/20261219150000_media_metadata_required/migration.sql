UPDATE "transactionMedia"
SET "mediaType" = CASE lower(substring("storageKey" from '[^.]+$'))
    WHEN 'png' THEN 'image/png'
    WHEN 'webp' THEN 'image/webp'
    ELSE 'image/jpeg'
END
WHERE "mediaType" IS NULL;

UPDATE "transactionMedia"
SET "filename" = 'photo-' || ("position" + 1) || '.' || substring("storageKey" from '[^.]+$')
WHERE "filename" IS NULL;

ALTER TABLE "transactionMedia" ALTER COLUMN "filename" SET NOT NULL,
ALTER COLUMN "mediaType" SET NOT NULL;
