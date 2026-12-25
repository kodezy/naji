CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "ReferenceKind" AS ENUM ('ASSET', 'SERVICE');

-- CreateTable
CREATE TABLE "referenceGame" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "namePt" TEXT,
    "sources" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "loadedAt" TIMESTAMP(3),

    CONSTRAINT "referenceGame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referenceServer" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "referenceServer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referenceCategory" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "kind" "ReferenceKind" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "referenceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referenceItem" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "namePt" TEXT,
    "searchText" TEXT NOT NULL,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "referenceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referenceService" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "namePt" TEXT,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "referenceService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "referenceGame_slug_key" ON "referenceGame"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "referenceServer_gameId_sourceId_key" ON "referenceServer"("gameId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "referenceCategory_gameId_kind_sourceId_key" ON "referenceCategory"("gameId", "kind", "sourceId");

-- CreateIndex
CREATE INDEX "referenceItem_searchText_idx" ON "referenceItem" USING GIN ("searchText" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "referenceItem_gameId_sourceId_key" ON "referenceItem"("gameId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "referenceService_gameId_sourceId_key" ON "referenceService"("gameId", "sourceId");

-- AddForeignKey
ALTER TABLE "referenceServer" ADD CONSTRAINT "referenceServer_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "referenceGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referenceCategory" ADD CONSTRAINT "referenceCategory_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "referenceGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referenceItem" ADD CONSTRAINT "referenceItem_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "referenceGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referenceItem" ADD CONSTRAINT "referenceItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "referenceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referenceService" ADD CONSTRAINT "referenceService_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "referenceGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referenceService" ADD CONSTRAINT "referenceService_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "referenceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
