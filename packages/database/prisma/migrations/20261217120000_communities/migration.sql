-- CreateEnum
CREATE TYPE "CommunityNetwork" AS ENUM ('WHATSAPP', 'DISCORD', 'TELEGRAM', 'WEBSITE', 'OTHER');

-- CreateTable
CREATE TABLE "community" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "network" "CommunityNetwork" NOT NULL,
    "icon" TEXT NOT NULL,
    "link" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "community_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customerCommunity" (
    "userId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "communityId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customerCommunity_pkey" PRIMARY KEY ("customerId","communityId")
);

-- CreateIndex
CREATE UNIQUE INDEX "community_userId_name_key" ON "community" ("userId", (lower("name")));

-- CreateIndex
CREATE INDEX "customerCommunity_userId_communityId_idx" ON "customerCommunity"("userId", "communityId");

-- AddForeignKey
ALTER TABLE "community" ADD CONSTRAINT "community_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customerCommunity" ADD CONSTRAINT "customerCommunity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customerCommunity" ADD CONSTRAINT "customerCommunity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customerCommunity" ADD CONSTRAINT "customerCommunity_communityId_fkey" FOREIGN KEY ("communityId") REFERENCES "community"("id") ON DELETE CASCADE ON UPDATE CASCADE;
