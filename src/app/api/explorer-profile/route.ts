import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

const SMTP_CONFIG = {
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: "premhagaragi@gmail.com",
    pass: "efwcuvkgmjmxqtyx",
  },
};

const RECIPIENT_EMAIL = "onexdestinybusiness@gmail.com";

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
      whatsapp = "",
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
    } = data;

    if (!fullName || !email) {
      return NextResponse.json(
        { success: false, error: "Full name and email are required." },
        {
          status: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
        }
      );
    }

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
              `<span style="display:inline-block;background:#fce7f3;color:#9d174d;border:1px solid #fbcfe8;border-radius:12px;padding:3px 10px;margin:2px 4px 2px 0;font-size:12px;font-weight:600;">${item}</span>`
          )
          .join(" ");
      }
      return items || "<em>None</em>";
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
            <td style="background:linear-gradient(135deg, #be185d 0%, #e11d48 50%, #fb7185 100%);padding:32px 28px;text-align:center;color:#ffffff;">
              <p style="margin:0 0 6px 0;letter-spacing:3px;text-transform:uppercase;font-size:11px;font-weight:700;color:#ffe4e6;">✦ ONE-X-DESTINY · EXPEDITION DISPATCH ✦</p>
              <h1 style="margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">New Explorer Profile Unlocked ✨</h1>
              <p style="margin:8px 0 0 0;font-size:14px;color:#ffe4e6;">A new explorer has submitted their blueprint for Batch Nº 001</p>
            </td>
          </tr>

          <!-- Key Details Callout -->
          <tr>
            <td style="padding:28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff1f2;border:1px solid #fecdd3;border-radius:12px;margin-bottom:24px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" width="100%" cellpadding="4" cellspacing="0">
                      <tr>
                        <td width="35%" style="font-size:12px;font-weight:700;text-transform:uppercase;color:#9f1239;letter-spacing:1px;">Explorer Name:</td>
                        <td style="font-size:16px;font-weight:800;color:#881337;">${fullName}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#9f1239;letter-spacing:1px;">Email Address:</td>
                        <td style="font-size:15px;color:#1f2937;"><a href="mailto:${email}" style="color:#e11d48;text-decoration:none;font-weight:600;">${email}</a></td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#9f1239;letter-spacing:1px;">WhatsApp / Phone:</td>
                        <td style="font-size:15px;color:#1f2937;"><a href="https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}" style="color:#059669;text-decoration:none;font-weight:700;">${whatsapp || "Not provided"}</a></td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#9f1239;letter-spacing:1px;">Gender:</td>
                        <td style="font-size:14px;color:#374151;">${gender || "Not specified"}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#9f1239;letter-spacing:1px;">Date of Birth:</td>
                        <td style="font-size:14px;color:#374151;">${dob || "Not specified"}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;font-weight:700;text-transform:uppercase;color:#9f1239;letter-spacing:1px;">Life Chapter:</td>
                        <td style="font-size:14px;font-weight:600;color:#9f1239;">${chapterDisplay}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Detailed Answers Section -->
              <h3 style="margin:24px 0 12px 0;font-size:15px;text-transform:uppercase;letter-spacing:1px;color:#9f1239;border-bottom:2px solid #fecdd3;padding-bottom:6px;">
                Travel Preferences & Profile
              </h3>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#881337;">1. Dream Disappearance Destination:</p>
                <div style="padding:10px 14px;background:#fdf2f8;border-left:4px solid #f43f5e;border-radius:4px;font-size:14px;color:#4a044e;font-weight:600;">
                  ${destinationDisplay}
                </div>
              </div>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#881337;">2. Explorer Persona / Experience Collector Traits:</p>
                <div>${formatList(collectorTraits)}</div>
              </div>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#881337;">3. Preferred Kind of Escape:</p>
                <div>${formatList(escapeKinds)}</div>
              </div>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#881337;">4. Tourist Destination Wishlist:</p>
                <div>${formatList(wishlistDestinations)}</div>
              </div>

              <div style="margin-bottom:18px;">
                <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#881337;">5. Travel Dopamine & Interests:</p>
                <div>${formatList(interests)}</div>
              </div>

              ${
                notes
                  ? `
                <div style="margin-bottom:18px;">
                  <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#881337;">Additional Notes / Secret Dreams:</p>
                  <div style="padding:12px;background:#fdf2f8;border:1px dashed #f472b6;border-radius:8px;font-size:14px;color:#374151;white-space:pre-wrap;">${notes}</div>
                </div>
              `
                  : ""
              }

              <!-- Submission Metadata -->
              <div style="margin-top:28px;padding-top:16px;border-top:1px solid #f3e8ff;font-size:12px;color:#9ca3af;text-align:center;">
                <p style="margin:0 0 4px 0;">Submitted on: <strong style="color:#6b7280;">${timestamp}</strong></p>
                <p style="margin:0;">Dispatched automatically by ONE-X-DESTINY Web Core</p>
              </div>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const transporter = nodemailer.createTransport(SMTP_CONFIG);

    const info = await transporter.sendMail({
      from: `"ONE-X-DESTINY Explorer Form" <${SMTP_CONFIG.auth.user}>`,
      to: RECIPIENT_EMAIL,
      replyTo: email,
      subject: `🌟 New Explorer Profile: ${fullName} (${whatsapp || email})`,
      text: `New Explorer Profile:\n\nName: ${fullName}\nEmail: ${email}\nWhatsApp: ${whatsapp}\nGender: ${gender}\nDOB: ${dob}\nChapter: ${chapterDisplay}\nDestination: ${destinationDisplay}\nCollector Traits: ${Array.isArray(collectorTraits) ? collectorTraits.join(", ") : collectorTraits}\nKind of Escape: ${Array.isArray(escapeKinds) ? escapeKinds.join(", ") : escapeKinds}\nWishlist: ${Array.isArray(wishlistDestinations) ? wishlistDestinations.join(", ") : wishlistDestinations}\nInterests: ${Array.isArray(interests) ? interests.join(", ") : interests}\nNotes: ${notes}\nTimestamp: ${timestamp}`,
      html: htmlContent,
    });

    console.log("Explorer profile email sent successfully:", info.messageId);

    return NextResponse.json(
      {
        success: true,
        message: "Explorer profile submitted successfully! Welcome aboard.",
        messageId: info.messageId,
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
