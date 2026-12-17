-- CreateTable
CREATE TABLE "public"."AiThread" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "projectId" INTEGER NOT NULL,
    "pending" TEXT[],
    "touchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AiRequestLog" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiRequestLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiThread_userId_idx" ON "public"."AiThread"("userId");

-- CreateIndex
CREATE INDEX "AiRequestLog_userId_createdAt_idx" ON "public"."AiRequestLog"("userId", "createdAt");
