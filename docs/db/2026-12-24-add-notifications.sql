-- Notifications for the phone app: which phones, what each guest chose, what was sent, and trips they looked at.
-- Only creates things; nothing existing changes.
-- Do NOT use `prisma db push` here: it would delete User.marketingOptIn.
-- Run once, in the Supabase SQL editor, AFTER 2026-12-24-add-app-sessions.sql. It all applies or none of it does.
-- Until it is run, everything works as before and no notifications go out.

BEGIN;

-- CreateTable
CREATE TABLE "PushDevice" (
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("sessionId")
);

-- CreateTable
CREATE TABLE "PushChoices" (
    "userId" TEXT NOT NULL,
    "bookings" BOOLEAN NOT NULL DEFAULT true,
    "refunds" BOOLEAN NOT NULL DEFAULT true,
    "documents" BOOLEAN NOT NULL DEFAULT true,
    "travel" BOOLEAN NOT NULL DEFAULT true,
    "help" BOOLEAN NOT NULL DEFAULT true,
    "looked" BOOLEAN NOT NULL DEFAULT false,
    "lookedAt" TIMESTAMP(3),
    "lookedWords" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushChoices_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PushMessage" (
    "id" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "image" TEXT,
    "hush" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "notBefore" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "tickets" JSONB,
    "lastError" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LookedTrip" (
    "userId" TEXT NOT NULL,
    "tripSlug" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "priceSeen" INTEGER NOT NULL,
    "datesSeen" TEXT[],
    "departureId" TEXT,
    "leftCheckoutAt" TIMESTAMP(3),
    "muted" BOOLEAN NOT NULL DEFAULT false,
    "lookedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LookedTrip_pkey" PRIMARY KEY ("userId","tripSlug")
);

-- CreateIndex
CREATE UNIQUE INDEX "PushDevice_token_key" ON "PushDevice"("token");

-- CreateIndex
CREATE INDEX "PushDevice_userId_idx" ON "PushDevice"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PushMessage_dedupeKey_key" ON "PushMessage"("dedupeKey");

-- CreateIndex
CREATE INDEX "PushMessage_status_notBefore_idx" ON "PushMessage"("status", "notBefore");

-- CreateIndex
CREATE INDEX "PushMessage_userId_kind_sentAt_idx" ON "PushMessage"("userId", "kind", "sentAt");

-- CreateIndex
CREATE INDEX "LookedTrip_lookedAt_idx" ON "LookedTrip"("lookedAt");

-- AddForeignKey
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AppSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushChoices" ADD CONSTRAINT "PushChoices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushMessage" ADD CONSTRAINT "PushMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LookedTrip" ADD CONSTRAINT "LookedTrip_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Closed to Supabase's public API. The app connects as the owner.
ALTER TABLE "PushDevice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PushChoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PushMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LookedTrip" ENABLE ROW LEVEL SECURITY;

COMMIT;
