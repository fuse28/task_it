-- AlterTable
ALTER TABLE "public"."Session" ADD COLUMN     "previousRefreshHash" TEXT,
ADD COLUMN     "rotatedAt" TIMESTAMP(3);

