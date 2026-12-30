-- 30 Dec 2026. Run once in the Supabase SQL editor. Safe to run twice.
-- A log of every change staff make in the CRM, and sign-outs that end a staff session for real
-- (src/lib/admin/staff-log.ts). Until this runs, nothing is logged and sign-out only clears the cookie.
CREATE TABLE IF NOT EXISTS "StaffAction" (
  "id" TEXT PRIMARY KEY,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "staffId" TEXT NOT NULL,
  "staffEmail" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "target" TEXT
);
CREATE INDEX IF NOT EXISTS "StaffAction_at_idx" ON "StaffAction" ("at");
CREATE INDEX IF NOT EXISTS "StaffAction_staffId_idx" ON "StaffAction" ("staffId");

CREATE TABLE IF NOT EXISTS "StaffSignOut" (
  "userId" TEXT PRIMARY KEY,
  "at" TIMESTAMP(3) NOT NULL
);
