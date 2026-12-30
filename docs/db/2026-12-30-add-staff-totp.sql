-- Two-step sign-in for CRM staff (Settings > Two-step sign-in). New table only; safe to run more than once.
CREATE TABLE IF NOT EXISTS "StaffTotp" (
  "userId" TEXT PRIMARY KEY,
  "secret" TEXT NOT NULL,
  "enabledAt" TIMESTAMP(3),
  "lastStep" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
