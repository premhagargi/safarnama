-- 30 Dec 2026. Run once in the Supabase SQL editor. Safe to run twice.
-- Suppliers, what each departure costs, and its host (CRM > Suppliers and Departures).
CREATE TABLE IF NOT EXISTS "Supplier" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "contactName" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "city" TEXT,
  "gstin" TEXT,
  "notes" TEXT,
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "Supplier_kind_idx" ON "Supplier" ("kind");

CREATE TABLE IF NOT EXISTS "DepartureCost" (
  "id" TEXT PRIMARY KEY,
  "departureId" TEXT NOT NULL,
  "supplierId" TEXT REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "label" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "perPerson" BOOLEAN NOT NULL DEFAULT false,
  "dueOn" TIMESTAMP(3),
  "paidOn" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "DepartureCost_departureId_idx" ON "DepartureCost" ("departureId");

CREATE TABLE IF NOT EXISTS "DepartureHost" (
  "departureId" TEXT PRIMARY KEY,
  "hostName" TEXT NOT NULL,
  "hostPhone" TEXT,
  "briefing" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
