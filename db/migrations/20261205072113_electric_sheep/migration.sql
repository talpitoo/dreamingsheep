-- AlterTable
ALTER TABLE "Dream" ADD COLUMN     "interpretation" JSONB;

-- AlterTable
ALTER TABLE "Symbol" ADD COLUMN     "interpretation" JSONB;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "electricSheep" BOOLEAN NOT NULL DEFAULT false;
