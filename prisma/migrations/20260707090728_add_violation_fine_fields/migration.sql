-- CreateEnum
CREATE TYPE "LiableParty" AS ENUM ('DRIVER', 'COMPANY', 'WORKING_TIME');

-- AlterTable
ALTER TABLE "Violation" ADD COLUMN     "category" TEXT,
ADD COLUMN     "fineEur" INTEGER,
ADD COLUMN     "liableParty" "LiableParty";
