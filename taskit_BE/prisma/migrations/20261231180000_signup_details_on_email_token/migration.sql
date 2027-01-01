-- AlterTable
ALTER TABLE "public"."EmailToken" ADD COLUMN     "accountType" TEXT,
ADD COLUMN     "name" TEXT,
ADD COLUMN     "passwordHash" TEXT;

