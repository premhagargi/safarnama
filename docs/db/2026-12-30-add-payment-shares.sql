-- Group bookings paid in shares (each friend by link, then the lead pays what's left).
-- New table only; safe to run more than once.
CREATE TABLE IF NOT EXISTS "PaymentShare" (
  "id" TEXT PRIMARY KEY,
  "bookingId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "label" TEXT NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "paidAt" TIMESTAMP(3),
  "paidByLead" BOOLEAN NOT NULL DEFAULT false,
  "paymentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentShare_bookingId_position_key" ON "PaymentShare" ("bookingId", "position");
CREATE INDEX IF NOT EXISTS "PaymentShare_bookingId_idx" ON "PaymentShare" ("bookingId");
