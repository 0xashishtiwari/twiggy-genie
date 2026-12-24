-- CreateEnum
CREATE TYPE "SpicePreference" AS ENUM ('MILD', 'MEDIUM', 'HOT');

-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN "spicePreference" "SpicePreference" NOT NULL DEFAULT 'MEDIUM',
ADD COLUMN "notifications" BOOLEAN NOT NULL DEFAULT true;
