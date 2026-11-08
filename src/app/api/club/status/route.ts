import { NextRequest, NextResponse } from "next/server";
import { normalizePhoneNumber } from "@/lib/phone";
import { getPrisma } from "@/lib/prisma";
import crypto from "crypto";

export const dynamic = "force-dynamic";

// Anti-abuse rate limiter: 15 checks per minute per IP
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const MAX_CHECKS_PER_MINUTE = 15;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + 60 * 1000 });
    return true;
  }

  if (entry.count >= MAX_CHECKS_PER_MINUTE) {
    return false;
  }

  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";
    const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);

    if (!checkRateLimit(ipHash)) {
      return NextResponse.json(
        { found: false, error: "Too many checks. Please wait a minute before trying again." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawPhone = String(body?.phone || "").trim();

    if (!rawPhone) {
      return NextResponse.json(
        { found: false, error: "Phone number is required." },
        { status: 400 }
      );
    }

    const phoneResult = normalizePhoneNumber(rawPhone);
    if (!phoneResult.isValid) {
      return NextResponse.json(
        { found: false, error: "Please enter a valid phone number with country code." },
        { status: 400 }
      );
    }

    const normalized = phoneResult.normalized;
    const client = getPrisma();

    if (client) {
      try {
        // 1. Check for confirmed/completed bookings
        const bookings = await client.booking.findMany({
          where: {
            OR: [
              { leadPhone: normalized },
              { user: { phone: normalized } },
            ],
            status: { in: ["CONFIRMED", "COMPLETED"] },
          },
          select: {
            id: true,
            leadName: true,
            bookingNumber: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        });

        // 2. Check for early Founding Explorer submission
        const explorer = await client.explorerSubmission.findFirst({
          where: { normalizedPhone: normalized },
          select: {
            id: true,
            fullName: true,
            passSerial: true,
            createdAt: true,
          },
        });

        if (bookings.length > 0) {
          const leadName = bookings[0].leadName || "Explorer";
          const firstName = leadName.split(" ")[0];
          const isPatron = bookings.length >= 3;
          const tier = isPatron ? "Founding Patron" : "Member";
          const credits = bookings.length * 5000;
          const hashNum = Math.abs(hashCode(normalized)) % 900 + 100;
          const memberNumber = isPatron ? `OXD-P-${hashNum}` : `OXD-M-${hashNum}`;

          return NextResponse.json({
            found: true,
            firstName,
            tier,
            memberNumber,
            credits: `₹${credits.toLocaleString("en-IN")}`,
            completedTrips: bookings.length,
            statusLabel: isPatron ? "Active Founding Patron" : "Active Member",
            perks: [
              "7-day priority booking on all seasonal departures",
              "Solid milled brass tag issued for your journeys",
              `Available ledger balance: ₹${credits.toLocaleString("en-IN")}`,
              "Named Expedition Designer WhatsApp line active",
              "Zero-fee date shifting privileges",
            ],
          });
        }

        if (explorer) {
          const leadName = explorer.fullName || "Explorer";
          const firstName = leadName.split(" ")[0];
          const hashNum = explorer.passSerial || `OXD-FE-${Math.abs(hashCode(normalized)) % 900 + 100}`;

          return NextResponse.json({
            found: true,
            firstName,
            tier: "Founding Explorer",
            memberNumber: hashNum,
            credits: "₹5,000",
            completedTrips: 0,
            statusLabel: "Founding Cohort Batch Nº 001",
            perks: [
              "Early priority access for Batch Nº 001",
              "₹5,000 welcome credit for your first journey",
              "Dedicated expedition briefing line",
              "Numbered destination card collection pass",
            ],
          });
        }

        // 3. Check for approved Club invitation
        const approvedInquiry = await client.inquiry.findFirst({
          where: {
            OR: [
              { normalizedPhone: normalized },
              { phone: normalized },
              { phone: rawPhone },
            ],
            status: "APPROVED",
          },
          select: {
            id: true,
            name: true,
            payload: true,
            createdAt: true,
          },
        });

        if (approvedInquiry) {
          const leadName = approvedInquiry.name || "Member";
          const firstName = leadName.split(" ")[0];
          const payload = (approvedInquiry.payload as Record<string, unknown>) || {};
          const passNum = (payload.passSerial as string) || `OXD-FC-${Math.abs(hashCode(normalized)) % 900 + 100}`;

          return NextResponse.json({
            found: true,
            firstName,
            tier: "Founding Member",
            memberNumber: passNum,
            credits: "₹5,000",
            completedTrips: 0,
            statusLabel: "Founding Cohort Batch Nº 001 (Approved)",
            perks: [
              "Early priority booking on all seasonal departures",
              "₹5,000 welcome credit for your first journey",
              "Dedicated expedition briefing line",
              "Private member room and preview access",
            ],
          });
        }
      } catch (dbErr) {
        console.warn("[club/status] Database query notice:", dbErr);
      }
    }

    // Not found in database
    return NextResponse.json({
      found: false,
      message: "No active membership record found for this number. Request an invitation below to join Batch Nº 001.",
    });
  } catch (error) {
    console.error("[club/status] Server error:", error);
    return NextResponse.json({ found: false, error: "Something went wrong." }, { status: 500 });
  }
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
