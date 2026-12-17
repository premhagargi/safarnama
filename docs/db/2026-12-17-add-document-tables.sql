-- Tables for passport and ID details. Only creates things; nothing existing changes.
-- Do NOT use `prisma db push` here: it would delete User.marketingOptIn.

BEGIN;

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('SUBMITTED', 'CHECKED', 'REJECTED');

-- CreateTable
CREATE TABLE "TravellerDocument" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "travellerIndex" INTEGER NOT NULL,
    "docType" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "last4" TEXT NOT NULL,
    "expiresOn" TEXT,
    "status" "DocumentStatus" NOT NULL DEFAULT 'SUBMITTED',
    "note" TEXT,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "deleteAfter" TIMESTAMP(3) NOT NULL,
    "purgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

CONSTRAINT "TravellerDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentFile" (
    "documentId" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,

CONSTRAINT "DocumentFile_pkey" PRIMARY KEY ("documentId")
);

-- CreateTable
CREATE TABLE "DocumentAccessLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "documentId" TEXT,
    "adminId" TEXT,
    "adminEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "DocumentAccessLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentRequest" (
    "bookingId" TEXT NOT NULL,
    "lastSentAt" TIMESTAMP(3),
    "autoSent" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("bookingId")
);

-- CreateIndex
CREATE INDEX "TravellerDocument_status_idx" ON "TravellerDocument"("status");

-- CreateIndex
CREATE UNIQUE INDEX "TravellerDocument_bookingId_travellerIndex_key" ON "TravellerDocument"("bookingId", "travellerIndex");

-- CreateIndex
CREATE INDEX "DocumentAccessLog_bookingId_createdAt_idx" ON "DocumentAccessLog"("bookingId", "createdAt");

-- Closed to Supabase's public API. The app connects as the owner.
ALTER TABLE "TravellerDocument" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentFile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentAccessLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentRequest" ENABLE ROW LEVEL SECURITY;

COMMIT;
