-- AlterTable
ALTER TABLE "category" ADD COLUMN "icon" TEXT NOT NULL DEFAULT 'tag';

UPDATE "category" SET "icon" = 'package' WHERE "name" = 'Item';
UPDATE "category" SET "icon" = 'user-round' WHERE "name" = 'Character';
UPDATE "category" SET "icon" = 'coins' WHERE "name" = 'Currency';
