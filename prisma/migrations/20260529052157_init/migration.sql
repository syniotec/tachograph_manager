-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'FLEET_MANAGER', 'DISPATCHER');

-- CreateEnum
CREATE TYPE "ParseStatus" AS ENUM ('OK', 'PARTIAL', 'ERROR', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "DeadlineType" AS ENUM ('DRIVER_CARD_DOWNLOAD', 'VEHICLE_MASS_STORAGE', 'CALIBRATION_57B');

-- CreateEnum
CREATE TYPE "DeadlineStatus" AS ENUM ('OK', 'WARNING', 'OVERDUE', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "ViolationSeverity" AS ENUM ('MINOR', 'SERIOUS', 'VERY_SERIOUS', 'MOST_SERIOUS');

-- CreateTable
CREATE TABLE "Company" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "companyId" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "role" "Role" NOT NULL DEFAULT 'DISPATCHER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Driver" (
    "id" TEXT NOT NULL,
    "companyId" INTEGER NOT NULL,
    "cardNumber" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "isStub" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL,
    "companyId" INTEGER NOT NULL,
    "vuSerial" TEXT,
    "vin" TEXT,
    "registration" TEXT,
    "manufacturer" TEXT,
    "calibrationDate57b" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TachoFile" (
    "id" TEXT NOT NULL,
    "companyId" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploadedById" TEXT,
    "parseStatus" "ParseStatus" NOT NULL DEFAULT 'OK',
    "parseError" TEXT,
    "lastActivityAt" TIMESTAMP(3),
    "coverageStart" TIMESTAMP(3),
    "episodeCount" INTEGER,
    "totalSampleMinutes" INTEGER,
    "isProbableDuplicate" BOOLEAN NOT NULL DEFAULT false,
    "vuSerial" TEXT,
    "cardNumber" TEXT,

    CONSTRAINT "TachoFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrivingSession" (
    "id" TEXT NOT NULL,
    "companyId" INTEGER NOT NULL,
    "tachoFileId" TEXT NOT NULL,
    "vehicleId" TEXT,
    "driverId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "sampleCount" INTEGER NOT NULL,
    "maxSpeedKmh" INTEGER NOT NULL,
    "avgSpeedKmh" DOUBLE PRECISION NOT NULL,
    "hasOverspeed" BOOLEAN NOT NULL DEFAULT false,
    "speedData" BYTEA NOT NULL,

    CONSTRAINT "DrivingSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeadlineTracker" (
    "id" TEXT NOT NULL,
    "companyId" INTEGER NOT NULL,
    "type" "DeadlineType" NOT NULL,
    "vehicleId" TEXT,
    "driverId" TEXT,
    "lastCompletedAt" TIMESTAMP(3),
    "intervalDays" INTEGER NOT NULL,
    "nextDueAt" TIMESTAMP(3),
    "status" "DeadlineStatus" NOT NULL DEFAULT 'INCOMPLETE',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeadlineTracker_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Violation" (
    "id" TEXT NOT NULL,
    "companyId" INTEGER NOT NULL,
    "driverId" TEXT,
    "vehicleId" TEXT,
    "sessionId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" "ViolationSeverity" NOT NULL,
    "isMock" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Violation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_companyId_idx" ON "User"("companyId");

-- CreateIndex
CREATE INDEX "Driver_companyId_idx" ON "Driver"("companyId");

-- CreateIndex
CREATE INDEX "Driver_companyId_isStub_idx" ON "Driver"("companyId", "isStub");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_companyId_cardNumber_key" ON "Driver"("companyId", "cardNumber");

-- CreateIndex
CREATE INDEX "Vehicle_companyId_idx" ON "Vehicle"("companyId");

-- CreateIndex
CREATE INDEX "Vehicle_companyId_registration_idx" ON "Vehicle"("companyId", "registration");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_companyId_vuSerial_key" ON "Vehicle"("companyId", "vuSerial");

-- CreateIndex
CREATE INDEX "TachoFile_companyId_idx" ON "TachoFile"("companyId");

-- CreateIndex
CREATE INDEX "TachoFile_companyId_vuSerial_lastActivityAt_idx" ON "TachoFile"("companyId", "vuSerial", "lastActivityAt");

-- CreateIndex
CREATE INDEX "TachoFile_companyId_uploadedAt_idx" ON "TachoFile"("companyId", "uploadedAt");

-- CreateIndex
CREATE INDEX "DrivingSession_companyId_startedAt_idx" ON "DrivingSession"("companyId", "startedAt");

-- CreateIndex
CREATE INDEX "DrivingSession_companyId_vehicleId_startedAt_idx" ON "DrivingSession"("companyId", "vehicleId", "startedAt");

-- CreateIndex
CREATE INDEX "DrivingSession_companyId_driverId_startedAt_idx" ON "DrivingSession"("companyId", "driverId", "startedAt");

-- CreateIndex
CREATE INDEX "DrivingSession_tachoFileId_idx" ON "DrivingSession"("tachoFileId");

-- CreateIndex
CREATE INDEX "DeadlineTracker_companyId_status_nextDueAt_idx" ON "DeadlineTracker"("companyId", "status", "nextDueAt");

-- CreateIndex
CREATE INDEX "DeadlineTracker_companyId_type_vehicleId_driverId_idx" ON "DeadlineTracker"("companyId", "type", "vehicleId", "driverId");

-- CreateIndex
CREATE INDEX "Violation_companyId_occurredAt_idx" ON "Violation"("companyId", "occurredAt");

-- CreateIndex
CREATE INDEX "Violation_companyId_severity_idx" ON "Violation"("companyId", "severity");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Driver" ADD CONSTRAINT "Driver_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TachoFile" ADD CONSTRAINT "TachoFile_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrivingSession" ADD CONSTRAINT "DrivingSession_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrivingSession" ADD CONSTRAINT "DrivingSession_tachoFileId_fkey" FOREIGN KEY ("tachoFileId") REFERENCES "TachoFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrivingSession" ADD CONSTRAINT "DrivingSession_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrivingSession" ADD CONSTRAINT "DrivingSession_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeadlineTracker" ADD CONSTRAINT "DeadlineTracker_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeadlineTracker" ADD CONSTRAINT "DeadlineTracker_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeadlineTracker" ADD CONSTRAINT "DeadlineTracker_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Violation" ADD CONSTRAINT "Violation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Violation" ADD CONSTRAINT "Violation_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Violation" ADD CONSTRAINT "Violation_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
