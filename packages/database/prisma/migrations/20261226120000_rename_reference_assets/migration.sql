ALTER TABLE "referenceItem" RENAME TO "referenceAsset";

ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_pkey" TO "referenceAsset_pkey";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_gameId_fkey" TO "referenceAsset_gameId_fkey";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_categoryId_fkey" TO "referenceAsset_categoryId_fkey";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_id_not_null" TO "referenceAsset_id_not_null";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_gameId_not_null" TO "referenceAsset_gameId_not_null";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_categoryId_not_null" TO "referenceAsset_categoryId_not_null";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_sourceId_not_null" TO "referenceAsset_sourceId_not_null";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_name_not_null" TO "referenceAsset_name_not_null";
ALTER TABLE "referenceAsset" RENAME CONSTRAINT "referenceItem_searchText_not_null" TO "referenceAsset_searchText_not_null";

ALTER INDEX "referenceItem_gameId_sourceId_key" RENAME TO "referenceAsset_gameId_sourceId_key";
ALTER INDEX "referenceItem_searchText_idx" RENAME TO "referenceAsset_searchText_idx";
