BEGIN;

ALTER TABLE "community" DROP COLUMN "network";
DROP TYPE "CommunityNetwork";

COMMIT;
