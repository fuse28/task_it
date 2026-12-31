-- AlterTable
ALTER TABLE "public"."Project" ADD COLUMN     "ownerId" INTEGER;

-- CreateIndex
CREATE INDEX "Project_ownerId_idx" ON "public"."Project"("ownerId");

-- AddForeignKey
ALTER TABLE "public"."Project" ADD CONSTRAINT "Project_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: existing projects had no owner. The longest-standing account on the team
-- (lowest user id) is the best available guess for the creator.
UPDATE "public"."Project" p
SET "ownerId" = (SELECT MIN(t."B") FROM "public"."_ProjectTeam" t WHERE t."A" = p."id")
WHERE p."ownerId" IS NULL;
