-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "schedulesJson" JSONB,
    "progressJson" JSONB,
    "reviewsJson" JSONB,
    "schedulesUpdatedAt" TIMESTAMP(3),
    "progressUpdatedAt" TIMESTAMP(3),
    "reviewsUpdatedAt" TIMESTAMP(3),
    "googleRefreshToken" TEXT,
    "googleCalendarId" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_deviceId_key" ON "User"("deviceId");
