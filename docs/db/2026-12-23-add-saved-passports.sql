-- Saved passports in the guest's account. Only creates things; nothing existing changes.
-- Do NOT use `prisma db push` here: it would delete User.marketingOptIn.
-- Run once, in the Supabase SQL editor. It all applies or none of it does.

BEGIN;

CREATE TABLE "SavedPassport" (
    "id" TEXT NOT NULL,
    "travellerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "last4" TEXT NOT NULL,
    "expiresOn" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedPassport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SavedPassport_travellerId_key" ON "SavedPassport"("travellerId");
CREATE INDEX "SavedPassport_userId_idx" ON "SavedPassport"("userId");

-- Deleting a saved traveller (or the account, which deletes its travellers) deletes the passport.
ALTER TABLE "SavedPassport" ADD CONSTRAINT "SavedPassport_travellerId_fkey"
    FOREIGN KEY ("travellerId") REFERENCES "SavedTraveller"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Closed to Supabase's public API. The app connects as the owner.
ALTER TABLE "SavedPassport" ENABLE ROW LEVEL SECURITY;

COMMIT;
