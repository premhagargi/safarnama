import { NextRequest, NextResponse } from "next/server";
import { normalizePhoneNumber } from "@/lib/phone";
import { getPrisma } from "@/lib/prisma";
import crypto from "crypto";

// In-memory rate limiting map: ip -> { count, resetTime }
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const MAX_CHECKS_PER_MINUTE = 20;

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
    // 1. IP extraction and privacy hashing
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";
    const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);

    // 2. Anti-enumeration rate limiting
    if (!checkRateLimit(ipHash)) {
      return NextResponse.json(
        {
          available: false,
          error: "Rate limit reached. Please wait a moment before trying again.",
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawPhone = body?.phone || "";

    if (!rawPhone || typeof rawPhone !== "string") {
      return NextResponse.json(
        { available: true, message: "Empty phone input" },
        { status: 200 }
      );
    }

    // 3. Normalize phone number to E.164
    const phoneResult = normalizePhoneNumber(rawPhone);
    if (!phoneResult.isValid) {
      // Not yet a valid full number; do not query database
      return NextResponse.json(
        { available: true, incomplete: true },
        { status: 200 }
      );
    }

    // 4. Query database if Prisma connection is active
    const client = getPrisma();
    if (client) {
      try {
        const existing = await client.explorerSubmission.findUnique({
          where: {
            unique_phone_per_campaign: {
              normalizedPhone: phoneResult.normalized,
              campaignId: "founding-explorer-2026",
            },
          },
          select: { id: true },
        });

        // Anti-enumeration: strictly return boolean availability, never user identities
        return NextResponse.json({
          available: !existing,
          normalized: phoneResult.normalized,
        });
      } catch (dbErr: any) {
        console.warn("Database check warning (checking phone availability):", dbErr.message);
        return NextResponse.json({ available: true });
      }
    }

    // Default when database credentials are not yet configured in environment
    return NextResponse.json({
      available: true,
      normalized: phoneResult.normalized,
    });
  } catch (error: any) {
    console.error("Phone verification error:", error);
    return NextResponse.json(
      { available: true },
      { status: 200 }
    );
  }
}
