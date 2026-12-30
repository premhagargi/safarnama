-- 30 Dec 2026. Run once in the Supabase SQL editor. Safe to run twice.
-- Sign-in limits and spent codes that hold across every server (src/lib/shared-limit.ts).
-- Until this runs, those limits fall back to each server's memory.
CREATE TABLE IF NOT EXISTS "RateCounter" (
  "key" TEXT PRIMARY KEY,
  "count" INTEGER NOT NULL DEFAULT 1,
  "resetAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "RateCounter_resetAt_idx" ON "RateCounter" ("resetAt");

