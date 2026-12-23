-- Visas per traveller, per booking. Only creates things; nothing existing changes.
-- Do NOT use `prisma db push` here: it would delete User.marketingOptIn.
-- Run once, in the Supabase SQL editor. It all applies or none of it does.

BEGIN;

CREATE TYPE "VisaStatus" AS ENUM ('NOT_STARTED', 'SUBMITTED', 'APPLIED', 'APPROVED', 'REJECTED');

CREATE TABLE "TravellerVisa" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "travellerIndex" INTEGER NOT NULL,
    "status" "VisaStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "note" TEXT,
    "validUntil" TEXT,
    "deleteAfter" TIMESTAMP(3) NOT NULL,
    "purgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TravellerVisa_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VisaFile" (
    "visaId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VisaFile_pkey" PRIMARY KEY ("visaId", "kind")
);

CREATE INDEX "TravellerVisa_status_idx" ON "TravellerVisa"("status");
CREATE UNIQUE INDEX "TravellerVisa_bookingId_travellerIndex_key" ON "TravellerVisa"("bookingId", "travellerIndex");

-- Closed to Supabase's public API. The app connects as the owner.
ALTER TABLE "TravellerVisa" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VisaFile" ENABLE ROW LEVEL SECURITY;

COMMIT;
