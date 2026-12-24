-- Phones signed in to the app. Only creates things; nothing existing changes.
-- Do NOT use `prisma db push` here: it would delete User.marketingOptIn.
-- Run once, in the Supabase SQL editor. It all applies or none of it does.
-- Until it is run, the app still signs in, and asks again after 7 days.

BEGIN;

CREATE TABLE "AppSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "previousHash" TEXT,
    "device" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AppSession_tokenHash_key" ON "AppSession"("tokenHash");
CREATE UNIQUE INDEX "AppSession_previousHash_key" ON "AppSession"("previousHash");
CREATE INDEX "AppSession_userId_idx" ON "AppSession"("userId");

-- Deleting an account signs its phones out.
ALTER TABLE "AppSession" ADD CONSTRAINT "AppSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Closed to Supabase's public API. The app connects as the owner.
ALTER TABLE "AppSession" ENABLE ROW LEVEL SECURITY;

COMMIT;
