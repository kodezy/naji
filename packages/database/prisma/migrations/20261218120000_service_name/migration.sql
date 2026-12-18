ALTER TABLE "serviceDetail" ADD COLUMN "name" TEXT;

INSERT INTO "serviceType" ("id", "userId", "gameId", "name", "createdAt", "updatedAt")
SELECT gen_random_uuid(), g."userId", g."id", d."name", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "game" g
CROSS JOIN (VALUES ('Level'), ('Quest'), ('Skill'), ('Other')) AS d("name")
ON CONFLICT DO NOTHING;
