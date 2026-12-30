-- Daily counts from trip page to checkout (CRM > Dashboard > From trip page to booking).
-- New table only; safe to run more than once.
CREATE TABLE IF NOT EXISTS "FunnelDay" (
  "day" TEXT NOT NULL,
  "tripSlug" TEXT NOT NULL,
  "step" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("day", "tripSlug", "step")
);
