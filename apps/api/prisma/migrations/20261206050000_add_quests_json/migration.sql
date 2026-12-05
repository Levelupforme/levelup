-- AlterTable
ALTER TABLE "User" ADD COLUMN "questsJson" JSONB;
ALTER TABLE "User" ADD COLUMN "questsUpdatedAt" TIMESTAMP(3);
