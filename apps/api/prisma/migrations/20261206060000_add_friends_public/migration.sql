-- AlterTable
ALTER TABLE "User" ADD COLUMN "friendsJson" JSONB;
ALTER TABLE "User" ADD COLUMN "publicProfileJson" JSONB;
ALTER TABLE "User" ADD COLUMN "friendCode" TEXT;
ALTER TABLE "User" ADD COLUMN "friendsUpdatedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "User_friendCode_key" ON "User"("friendCode");
