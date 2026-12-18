ALTER TABLE "serviceType" ADD COLUMN "icon" TEXT NOT NULL DEFAULT 'tag';

UPDATE "serviceType" SET "icon" = 'trending-up' WHERE "name" = 'Level';
UPDATE "serviceType" SET "icon" = 'scroll-text' WHERE "name" = 'Quest';
UPDATE "serviceType" SET "icon" = 'wand-sparkles' WHERE "name" = 'Skill';
