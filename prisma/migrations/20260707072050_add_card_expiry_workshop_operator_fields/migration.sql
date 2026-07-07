-- AlterEnum
ALTER TYPE "DeadlineType" ADD VALUE 'DRIVER_CARD_EXPIRY';

-- AlterTable
ALTER TABLE "Driver" ADD COLUMN     "cardExpiryDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "TachoFile" ADD COLUMN     "operatorAddress" TEXT,
ADD COLUMN     "operatorName" TEXT,
ADD COLUMN     "workshopCardNumber" TEXT;
