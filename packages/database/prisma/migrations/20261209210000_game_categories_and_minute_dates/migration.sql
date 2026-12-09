-- Categories belong to a game. Copy each user's categories onto every game, then drop the user-level rows.

DROP INDEX IF EXISTS "category_userId_name_key";

ALTER TABLE "category" ADD COLUMN IF NOT EXISTS "gameId" TEXT;

INSERT INTO "category" ("id", "userId", "gameId", "name", "icon", "createdAt", "updatedAt")
SELECT gen_random_uuid(), c."userId", g."id", c."name", c."icon", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "category" c
JOIN "game" g ON g."userId" = c."userId"
WHERE c."gameId" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "category" existing
    WHERE existing."gameId" = g."id" AND existing."name" = c."name"
  );

UPDATE "asset" a
SET "categoryId" = nc."id"
FROM "category" oc, "category" nc
WHERE a."categoryId" = oc."id"
  AND oc."gameId" IS NULL
  AND nc."userId" = oc."userId"
  AND nc."name" = oc."name"
  AND nc."gameId" = a."gameId";

DELETE FROM "category" WHERE "gameId" IS NULL;

INSERT INTO "category" ("id", "userId", "gameId", "name", "icon", "createdAt", "updatedAt")
SELECT gen_random_uuid(), g."userId", g."id", d."name", d."icon", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "game" g
CROSS JOIN (
  VALUES ('Item', 'package'), ('Character', 'user-round'), ('Currency', 'coins')
) AS d("name", "icon")
WHERE NOT EXISTS (
  SELECT 1 FROM "category" c WHERE c."gameId" = g."id" AND c."name" = d."name"
);

ALTER TABLE "category" ALTER COLUMN "gameId" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "category_gameId_name_key" ON "category"("gameId", "name");

CREATE INDEX IF NOT EXISTS "category_userId_idx" ON "category"("userId");

DO $$ BEGIN
  ALTER TABLE "category" ADD CONSTRAINT "category_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "game" DROP CONSTRAINT IF EXISTS "game_currencyAssetId_fkey";

DROP INDEX IF EXISTS "game_currencyAssetId_key";

ALTER TABLE "game" DROP COLUMN IF EXISTS "currencyAssetId";

ALTER TABLE "transaction" ALTER COLUMN "occurredOn" TYPE TIMESTAMP(3) USING "occurredOn"::timestamp;
