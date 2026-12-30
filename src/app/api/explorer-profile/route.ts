import { NextRequest, NextResponse } from "next/server";
import { formLimit } from "@/lib/shared-limit";
import nodemailer from "nodemailer";
import { normalizePhoneNumber } from "@/lib/phone";
import { getPrisma } from "@/lib/prisma";
import crypto from "crypto";
import {
  chips,
  dataTable,
  escapeHtml,
  escapeMultiline,
  heading,
  lede,
  note,
  plainText,
  renderEmail,
  section,
} from "@/lib/email-template";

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
const esc = escapeHtml;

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
  const limited = await formLimit(req, "explorer-profile", 5, 60 * 60_000);
  if (limited) return limited;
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

    const formatList = (items: string[] | string) =>
      chips(
        (Array.isArray(items) ? items : [items]).filter(
          (item): item is string => typeof item === "string" && item.trim().length > 0
        )
      );

    const asList = (items: string[] | string) =>
      (Array.isArray(items) ? items : [items]).filter(Boolean).join(", ") || "None given";

    const chapterDisplay =
      lifeChapter === "Other" && lifeChapterOther
        ? `Other: ${lifeChapterOther}`
        : lifeChapter || "Not specified";

    const destinationDisplay =
      dreamDestination === "Custom dream destination" && dreamDestinationCustom
        ? `Custom: ${dreamDestinationCustom}`
        : dreamDestination || "Not specified";

    const htmlContent = renderEmail({
      preheader: `${fullName} — ${destinationDisplay}`,
      eyebrow: `Explorer profile · ${timestamp}`,
      title: "New explorer profile",
      content: [
        heading("New explorer profile"),
        lede(
          `${esc(fullName)} submitted a profile. Contact details and stated preferences are below.`
        ),
        dataTable([
          {
            label: "Email",
            value: `<a href="mailto:${esc(email)}" style="color:#b31e3c;text-decoration:underline;">${esc(email)}</a>`,
          },
          normalizedPhone
            ? {
                label: "WhatsApp",
                value: `<a href="https://wa.me/${normalizedPhone.replace(/[^0-9]/g, "")}" style="color:#b31e3c;text-decoration:underline;">${esc(phoneResult.formattedDisplay)}</a>`,
              }
            : null,
          { label: "Gender", value: esc(gender || "Not given") },
          { label: "Date of birth", value: esc(dob || "Not given") },
          { label: "Life chapter", value: esc(chapterDisplay) },
          databaseRecordId
            ? { label: "Record", value: esc(databaseRecordId), mono: true }
            : null,
        ]),
        section("Dream destination", esc(destinationDisplay)),
        section("Wishlist", formatList(wishlistDestinations)),
        section("Interests", formatList(interests)),
        notes ? section("Notes", escapeMultiline(notes)) : "",
        note(`Submitted ${esc(timestamp)} IST.`),
      ].join("\n"),
      footerNote: "One X Destiny · Internal dispatch",
    });

    const textContent = plainText([
      `New explorer profile`,
      ``,
      `Name: ${fullName}`,
      `Email: ${email}`,
      normalizedPhone && `WhatsApp: ${phoneResult.formattedDisplay} (${normalizedPhone})`,
      `Gender: ${gender || "Not given"}`,
      `Date of birth: ${dob || "Not given"}`,
      `Life chapter: ${chapterDisplay}`,
      databaseRecordId && `Record: ${databaseRecordId}`,
      ``,
      `Dream destination: ${destinationDisplay}`,
      `Wishlist: ${asList(wishlistDestinations)}`,
      `Interests: ${asList(interests)}`,
      notes && `Notes: ${notes}`,
      ``,
      `Submitted ${timestamp} IST.`,
    ]);

    // 6. Optional Email Notification Dispatch via SMTP (non-blocking if SMTP network fails)
    try {
      if (!SMTP_CONFIG.auth.user || !SMTP_CONFIG.auth.pass) throw new Error("SMTP not configured (set SMTP_USER / SMTP_PASS)");
      const transporter = nodemailer.createTransport(SMTP_CONFIG);
      const emailPromise = transporter.sendMail({
        from: `"One X Destiny" <${SMTP_CONFIG.auth.user}>`,
        to: RECIPIENT_EMAIL,
        replyTo: email,
        subject: `New explorer profile: ${fullName} (${normalizedPhone || email})`,
        text: textContent,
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
