-- The host's private link per departure (CRM > Departures > a date > Copy host link).
-- New table only; safe to run more than once.
CREATE TABLE IF NOT EXISTS "HostLink" (
  "departureId" TEXT PRIMARY KEY,
  "version" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
