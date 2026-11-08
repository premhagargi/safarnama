import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { normalizePhoneNumber } from "@/lib/phone";
import { getPrisma } from "@/lib/prisma";
import crypto from "crypto";

/**
 * SMTP is configured from the environment (see .env.example). Credentials
 * used to be hardcoded in this file; they must never live in source.
 * If SMTP_USER / SMTP_PASS are unset, the submission is still saved to the
 * database and only the notification email is skipped.
 */
const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_CONFIG = {
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 465),
  secure: (process.env.SMTP_SECURE ?? "true") !== "false",
  auth: { user: SMTP_USER, pass: process.env.SMTP_PASS || "" },
  connectionTimeout: 3500,
  greetingTimeout: 3500,
  socketTimeout: 4000,
};

const RECIPIENT_EMAIL = process.env.EXPLORER_NOTIFY_TO || "onexdestinybusiness@gmail.com";

/** User-supplied text is untrusted: escape it before it goes into the HTML email. */
const esc = (v: unknown): string =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();

    const {
      fullName = "",
      gender = "",
      email = "",
      whatsapp = data.whatsapp || data.phone || "",
      dob = "",
      lifeChapter = "",
      lifeChapterOther = "",
      dreamDestination = "",
      dreamDestinationCustom = "",
      collectorTraits = [],
      escapeKinds = [],
      wishlistDestinations = [],
      interests = [],
      notes = "",
      revealedDestination = "",
      passSerial = "",
      referralCode = "",
    } = data;

    // 1. Server-side validation
    if (!fullName.trim() || !email.trim()) {
      return NextResponse.json(
        { success: false, error: "Full name and email are required." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (!whatsapp.trim()) {
      return NextResponse.json(
        { success: false, error: "Contact / WhatsApp number is required." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // 2. Phone normalization (E.164)
    const phoneResult = normalizePhoneNumber(whatsapp);
    if (!phoneResult.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide a valid phone number with country/area code.",
        },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const normalizedPhone = phoneResult.normalized;

    // 3. Client IP hashing for privacy/audit
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";
    const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);

    let databaseRecordId: string | null = null;

    // 4. Supabase Database Persistence & Duplicate Prevention via Prisma
    const client = getPrisma();
    if (client) {
      try {
        let validReferralCode: string | null = null;
        let scoutIdToIncrement: string | null = null;

        if (referralCode && typeof referralCode === "string") {
          const ref = await client.referralLink.findUnique({
            where: { code: referralCode.trim() },
            select: { code: true, scoutId: true },
          });
          if (ref) {
            validReferralCode = ref.code;
            scoutIdToIncrement = ref.scoutId;
          }
        }

        const submission = await client.explorerSubmission.create({
          data: {
            campaignId: "founding-explorer-2026",
            fullName: fullName.trim(),
            gender: gender || null,
            email: email.trim().toLowerCase(),
            rawPhone: whatsapp.trim(),
            normalizedPhone,
            dob: dob || null,
            lifeChapter: lifeChapter || null,
            lifeChapterOther: lifeChapterOther || null,
            dreamDestination: dreamDestination || null,
            dreamDestinationCustom: dreamDestinationCustom || null,
            wishlistDestinations: Array.isArray(wishlistDestinations) ? wishlistDestinations : [],
            interests: Array.isArray(interests) ? interests : [],
            notes: notes ? notes.trim() : null,
            revealedDestination: revealedDestination || null,
            passSerial: passSerial || null,
            ipHash,
            referralCode: validReferralCode,
          },
        });
        databaseRecordId = submission.id;

        if (scoutIdToIncrement) {
          client.scout
            .update({
              where: { id: scoutIdToIncrement },
              data: { totalConverted: { increment: 1 } },
            })
            .catch((err) => console.warn("Failed to increment scout conversion:", err));
        }
      } catch (dbErr: any) {
        // Handle Prisma unique constraint violation (P2002)
        if (dbErr.code === "P2002") {
          return NextResponse.json(
            {
              success: false,
              isDuplicatePhone: true,
              error: "This phone number has already been used to join the Explorer list.",
            },
            { status: 409, headers: { "Access-Control-Allow-Origin": "*" } }
          );
        }

        console.error("Database save failed:", dbErr);
        // Ensure failed database save NEVER produces false success
        return NextResponse.json(
          {
            success: false,
            error: "Unable to store your submission in our secure database. Please try again shortly.",
          },
          { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
    } else {
      console.warn("DATABASE_URL is not set. Database persistence skipped until Supabase credentials are configured.");
    }

    // 5. Prepare dispatch timestamp
    const timestamp = new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "medium",
    });

    const formatList = (items: string[] | string) => {
      if (Array.isArray(items)) {
        if (items.length === 0) return "<em>None selected</em>";
        return items
          .map(
            (item) =>
              `<span style="display:inline-block;background:#fce7f3;color:#9d174d;border:1px solid #fbcfe8;border-radius:12px;padding:3px 10px;margin:2px 4px 2px 0;font-size:12px;font-weight:600;">${esc(item)}</span>`
          )
          .join(" ");
      }
      return items ? esc(items) : "<em>None</em>";
    };

    const chapterDisplay =
      lifeChapter === "Other" && lifeChapterOther
        ? `Other: ${lifeChapterOther}`
        : lifeChapter || "Not specified";

    const destinationDisplay =
      dreamDestination === "Custom dream destination" && dreamDestinationCustom
        ? `Custom: ${dreamDestinationCustom}`
        : dreamDestination || "Not specified";

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>New Explorer Profile Submission</title>
      </head>
      <body style="margin:0;padding:24px;background-color:#fff5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #fbcfe8;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(244,63,94,0.1);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg, #0b3550 0%, #1a6e96 50%, #3ba4d9 100%);padding:32px 28px;text-align:center;color:#ffffff;">
              <p style="margin:0 0 6px 0;letter-spacing:3px;text-transform:uppercase;font-size:11px;font-weight:700;color:#e3f3fb;">✦ ONE-X-DESTINY · EXPEDITION DISPATCH ✦</p>
              <h1 style="margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">New Explorer Profile Unlocked ✨</h1>
              <p style="margin:8px 0 0 0;font-size:14px;color:#e3f3fb;">A new explorer has submitted their blueprint for Batch Nº 001</p>
            </td>
          </tr>

          <!-- Key Details Callout -->
          <tr>
            <td style="padding:28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4fafd;border:1px solid #d0e7f5;border-radius:12px;margin-bottom:24px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" width="100%" cellpadding="4" cellspacing="0">
                      <tr>
                        <td width="35%" style="font-size:12px;font-weight:700;text-transform:uppercase;color:#12577a;letter-spacing:1px;">Explorer Name:</td>
                        <td style="font-size:16px;font-weight:800;color:#0b3550;">${esc(fullName)}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#12577a;letter-spacing:1px;">Email Address:</td>
                        <td style="font-size:15px;color:#1f2937;"><a href="mailto:${esc(email)}" style="color:#1a6e96;text-decoration:none;font-weight:600;">${esc(email)}</a></td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#12577a;letter-spacing:1px;">WhatsApp / Phone:</td>
                        <td style="font-size:15px;color:#1f2937;">
                          <a href="https://wa.me/${normalizedPhone.replace(/[^0-9]/g, "")}" style="color:#059669;text-decoration:none;font-weight:700;">
                            ${esc(phoneResult.formattedDisplay)} (${esc(normalizedPhone)})
                          </a>
                        </td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#12577a;letter-spacing:1px;">Gender:</td>
                        <td style="font-size:14px;color:#374151;">${esc(gender || "Not specified")}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#12577a;letter-spacing:1px;">Date of Birth:</td>
                        <td style="font-size:14px;color:#374151;">${esc(dob || "Not specified")}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#12577a;letter-spacing:1px;">Life Chapter:</td>
                        <td style="font-size:14px;font-weight:600;color:#12577a;">${esc(chapterDisplay)}</td>
                      </tr>
                      ${databaseRecordId ? `
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#12577a;letter-spacing:1px;">Database Record:</td>
                        <td style="font-size:13px;font-family:monospace;color:#0b3550;">${esc(databaseRecordId)}</td>
                      </tr>
                      ` : ''}
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Detailed Answers Section -->
              <h3 style="margin:24px 0 12px 0;font-size:15px;text-transform:uppercase;letter-spacing:1px;color:#0b3550;border-bottom:2px solid #d0e7f5;padding-bottom:6px;">
                Travel Preferences & Profile
              </h3>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#0b3550;">1. Dream Destination:</p>
                <div style="padding:10px 14px;background:#f4fafd;border-left:4px solid #1a6e96;border-radius:4px;font-size:14px;color:#0b3550;font-weight:600;">
                  ${esc(destinationDisplay)}
                </div>
              </div>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#0b3550;">2. Tourist Destination Wishlist:</p>
                <div>${formatList(wishlistDestinations)}</div>
              </div>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#0b3550;">3. Travel Interests & Vibe:</p>
                <div>${formatList(interests)}</div>
              </div>

              ${
                notes
                  ? `
                <div style="margin-bottom:18px;">
                  <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#0b3550;">Additional Notes / Secret Dreams:</p>
                  <div style="padding:12px;background:#f4fafd;border:1px dashed #5cc9d6;border-radius:8px;font-size:14px;color:#374151;white-space:pre-wrap;">${esc(notes)}</div>
                </div>
              `
                  : ""
              }

              <!-- Submission Metadata -->
              <div style="margin-top:28px;padding-top:16px;border-top:1px solid #e3f3fb;font-size:12px;color:#9ca3af;text-align:center;">
                <p style="margin:0 0 4px 0;">Submitted on: <strong style="color:#6b7280;">${esc(timestamp)}</strong></p>
                <p style="margin:0;">Dispatched automatically by ONE-X-DESTINY Web Core</p>
              </div>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    // 6. Optional Email Notification Dispatch via SMTP (non-blocking if SMTP network fails)
    try {
      if (!SMTP_CONFIG.auth.user || !SMTP_CONFIG.auth.pass) throw new Error("SMTP not configured (set SMTP_USER / SMTP_PASS)");
      const transporter = nodemailer.createTransport(SMTP_CONFIG);
      const emailPromise = transporter.sendMail({
        from: `"ONE-X-DESTINY Explorer Form" <${SMTP_CONFIG.auth.user}>`,
        to: RECIPIENT_EMAIL,
        replyTo: email,
        subject: `🌟 New Explorer Profile: ${fullName} (${normalizedPhone || email})`,
        text: `New Explorer Profile:\n\nName: ${fullName}\nEmail: ${email}\nPhone: ${normalizedPhone}\nGender: ${gender}\nDOB: ${dob}\nChapter: ${chapterDisplay}\nDestination: ${destinationDisplay}\nWishlist: ${Array.isArray(wishlistDestinations) ? wishlistDestinations.join(", ") : wishlistDestinations}\nInterests: ${Array.isArray(interests) ? interests.join(", ") : interests}\nNotes: ${notes}\nTimestamp: ${timestamp}`,
        html: htmlContent,
      });

      // Bound SMTP execution to 3.5s max so slow handshakes never stall destination reveal
      await Promise.race([
        emailPromise,
        new Promise((resolve) => setTimeout(resolve, 3500)),
      ]);
    } catch (emailErr) {
      console.warn("SMTP email notification warning:", emailErr);
      // We don't fail the submission if email fails but DB succeeded
    }

    return NextResponse.json(
      {
        success: true,
        message: "Explorer profile submitted successfully! Welcome aboard.",
        submissionId: databaseRecordId || undefined,
        normalizedPhone,
      },
      {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
      }
    );
  } catch (error: any) {
    console.error("Failed to process explorer profile submission:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to submit explorer profile. Please try again.",
      },
      {
        status: 500,
        headers: { "Access-Control-Allow-Origin": "*" },
      }
    );
  }
}
