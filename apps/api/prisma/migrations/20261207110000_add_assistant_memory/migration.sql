-- AlterTable
ALTER TABLE "User" ADD COLUMN "assistantMemoryJson" JSONB,
ADD COLUMN "assistantMemoryUpdatedAt" TIMESTAMP(3);
