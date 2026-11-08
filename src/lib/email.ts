import nodemailer from "nodemailer";

const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const SMTP_HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_SECURE = process.env.SMTP_SECURE === "true" || SMTP_PORT === 465;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://onexdestiny.com";

function getTransporter() {
  if (!SMTP_USER || !SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 4000,
    socketTimeout: 5000,
  });
}

/** Sends immediate confirmation email to traveller when ticket is opened. */
export async function sendTicketConfirmationEmail({
  to,
  name,
  ticketNumber,
  subject,
  category,
  priority,
  bookingNumber,
  message,
}: {
  to: string;
  name: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  bookingNumber?: string | null;
  message: string;
}) {
  const trackerUrl = `${SITE_URL}/support/${encodeURIComponent(ticketNumber)}`;
  const transporter = getTransporter();

  console.log(`[Email] Ticket Confirmation dispatch -> ${to} (Ticket: ${ticketNumber})`);

  if (!transporter) {
    console.log(`[Email] SMTP not configured; tracker URL: ${trackerUrl}`);
    return;
  }

  const categoryLabel = category.replace(/_/g, " ");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 28px 24px; border: 1px solid #e8e0d2; background: #faf8f5; color: #16140f;">
      <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #8a6d33; font-weight: 600; margin: 0 0 10px 0;">
        ONE-X-DESTINY · Concierge Care
      </p>
      <h1 style="font-size: 22px; color: #16140f; margin: 0 0 16px 0; font-weight: 400; line-height: 1.3;">
        We've received your inquiry: <strong style="font-weight: 600;">${ticketNumber}</strong>
      </h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3a362f; margin: 0 0 20px 0;">
        Hello ${name}, your support request has been registered with our Expedition Concierge. A dedicated trip specialist is reviewing your inquiry.
      </p>

      <div style="background: #ffffff; border: 1px solid #e8e0d2; border-radius: 6px; padding: 18px 20px; margin: 0 0 24px 0;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="color: #7a7365; padding: 4px 0; width: 130px;">Ticket Reference</td>
            <td style="color: #16140f; font-weight: 600; font-family: monospace;">${ticketNumber}</td>
          </tr>
          <tr>
            <td style="color: #7a7365; padding: 4px 0;">Subject</td>
            <td style="color: #16140f; font-weight: 500;">${subject}</td>
          </tr>
          <tr>
            <td style="color: #7a7365; padding: 4px 0;">Category</td>
            <td style="color: #16140f;">${categoryLabel}</td>
          </tr>
          <tr>
            <td style="color: #7a7365; padding: 4px 0;">Priority</td>
            <td style="color: #8a6d33; font-weight: 600;">${priority}</td>
          </tr>
          ${
            bookingNumber
              ? `<tr>
                  <td style="color: #7a7365; padding: 4px 0;">Linked Booking</td>
                  <td style="color: #16140f; font-family: monospace; font-weight: 600;">${bookingNumber}</td>
                </tr>`
              : ""
          }
        </table>
        <div style="border-top: 1px dashed #e8e0d2; margin-top: 14px; padding-top: 12px;">
          <p style="font-size: 12px; color: #7a7365; margin: 0 0 6px 0; text-transform: uppercase; letter-spacing: 0.05em;">Your initial message:</p>
          <p style="font-size: 13px; color: #16140f; margin: 0; white-space: pre-wrap; font-style: italic;">"${message}"</p>
        </div>
      </div>

      <div style="text-align: center; margin: 28px 0;">
        <a href="${trackerUrl}" style="display: inline-block; background: #16140f; color: #fbf8f3; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; text-decoration: none; padding: 13px 26px; border-radius: 4px;">
          Open Live Concierge Chat →
        </a>
      </div>

      <p style="font-size: 12px; color: #7a7365; line-height: 1.5; margin: 0;">
        Our team responds within 3 hours during active hours (08:00 – 22:00 IST). For urgent disruptions within 24 hours of departure, your call is prioritized at +91 98765 43210.
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"ONE-X Concierge" <${SMTP_USER}>`,
      to,
      subject: `[${ticketNumber}] Support Ticket Confirmed: ${subject}`,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send ticket confirmation:", err);
  }
}

/** Sends notification email when a concierge agent replies to a ticket. */
export async function sendTicketAgentReplyEmail({
  to,
  name,
  ticketNumber,
  subject,
  agentName,
  replyMessage,
}: {
  to: string;
  name: string;
  ticketNumber: string;
  subject: string;
  agentName: string;
  replyMessage: string;
}) {
  const trackerUrl = `${SITE_URL}/support/${encodeURIComponent(ticketNumber)}`;
  const transporter = getTransporter();

  if (!transporter) return;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 28px 24px; border: 1px solid #e8e0d2; background: #faf8f5; color: #16140f;">
      <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #8a6d33; font-weight: 600; margin: 0 0 10px 0;">
        ONE-X-DESTINY · Concierge Update
      </p>
      <h1 style="font-size: 20px; color: #16140f; margin: 0 0 14px 0; font-weight: 400; line-height: 1.3;">
        New response on ticket <strong style="font-weight: 600;">${ticketNumber}</strong>
      </h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3a362f; margin: 0 0 18px 0;">
        Hello ${name}, ${agentName} from the ONE-X Expedition Team has responded to your inquiry:
      </p>

      <div style="background: #ffffff; border-left: 3px solid #8a6d33; border-radius: 4px; padding: 16px 18px; margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #16140f;">
        ${replyMessage.replace(/\n/g, "<br>")}
      </div>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${trackerUrl}" style="display: inline-block; background: #16140f; color: #fbf8f3; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; text-decoration: none; padding: 12px 24px; border-radius: 4px;">
          View & Reply in Chat →
        </a>
      </div>

      <p style="font-size: 12px; color: #7a7365; margin: 0;">
        You can reply directly by clicking the link above or tracking ticket <strong>${ticketNumber}</strong> in the ONE-X Support Hub.
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"ONE-X Concierge" <${SMTP_USER}>`,
      to,
      subject: `[Update ${ticketNumber}] ${agentName} responded: ${subject}`,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send agent reply email:", err);
  }
}

/** Sends notification email when a ticket is resolved or closed. */
export async function sendTicketClosedEmail({
  to,
  name,
  ticketNumber,
  subject,
  resolutionNotes,
}: {
  to: string;
  name: string;
  ticketNumber: string;
  subject: string;
  resolutionNotes?: string | null;
}) {
  const trackerUrl = `${SITE_URL}/support/${encodeURIComponent(ticketNumber)}`;
  const transporter = getTransporter();

  if (!transporter) return;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 28px 24px; border: 1px solid #e8e0d2; background: #faf8f5; color: #16140f;">
      <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #2e7d32; font-weight: 600; margin: 0 0 10px 0;">
        ONE-X-DESTINY · Ticket Resolved
      </p>
      <h1 style="font-size: 20px; color: #16140f; margin: 0 0 14px 0; font-weight: 400; line-height: 1.3;">
        Ticket <strong style="font-weight: 600;">${ticketNumber}</strong> has been resolved
      </h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3a362f; margin: 0 0 16px 0;">
        Hello ${name}, your support request regarding "<strong>${subject}</strong>" has been marked as resolved by our concierge team.
      </p>

      ${
        resolutionNotes
          ? `<div style="background: #ffffff; border: 1px solid #e8e0d2; border-radius: 4px; padding: 14px 16px; margin: 0 0 20px 0; font-size: 13px; color: #3a362f;">
              <strong style="color: #16140f; display: block; margin-bottom: 4px;">Resolution Summary:</strong>
              ${resolutionNotes}
            </div>`
          : ""
      }

      <div style="text-align: center; margin: 24px 0;">
        <a href="${trackerUrl}" style="display: inline-block; background: #16140f; color: #fbf8f3; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; text-decoration: none; padding: 12px 24px; border-radius: 4px;">
          View Full Conversation →
        </a>
      </div>

      <p style="font-size: 12px; color: #7a7365; margin: 0;">
        If you require additional assistance on this matter, simply send a reply from the chat page to reopen the conversation.
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"ONE-X Concierge" <${SMTP_USER}>`,
      to,
      subject: `[Resolved] Ticket ${ticketNumber}: ${subject}`,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send ticket closed email:", err);
  }
}

/** Sends sharp, branded confirmation email when an admin approves a Club Membership Invitation. */
export async function sendClubInvitationApprovedEmail({
  to,
  name,
  passNumber,
  city,
  wishlist,
}: {
  to: string;
  name: string;
  passNumber: string;
  city?: string | null;
  wishlist?: string | null;
}) {
  const portalUrl = `${SITE_URL}/members`;
  const logoUrl = `${SITE_URL}/brand/logo.png`;
  const transporter = getTransporter();

  console.log(`[Email] Club Invitation Approval dispatch -> ${to} (Pass: ${passNumber})`);

  if (!transporter) {
    console.log(`[Email] SMTP not configured; portal URL: ${portalUrl}`);
    return;
  }

  const html = `
    <div style="margin: 0 auto; max-width: 440px; background: #0C0E12; border: 1px solid #232731; border-radius: 12px; padding: 24px 22px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #E5E7EB;">
      <div style="text-align: center; margin-bottom: 12px;">
        <img src="${logoUrl}" alt="ONE-X-DESTINY" width="130" style="display: block; margin: 0 auto 12px auto; max-width: 130px; height: auto;" />
        <div style="font-size: 9px; letter-spacing: 0.22em; text-transform: uppercase; color: #C9A86A; font-weight: 700;">
          FOUNDING COHORT · BATCH Nº 001
        </div>
      </div>

      <h1 style="font-size: 20px; font-weight: 500; color: #FFFFFF; text-align: center; margin: 0 0 10px 0; letter-spacing: -0.01em;">
        Invitation Accepted
      </h1>

      <p style="font-size: 13px; line-height: 1.5; color: #9CA3AF; text-align: center; margin: 0 0 18px 0;">
        Welcome, <strong style="color: #F3F4F6;">${name}</strong>. Your membership to the private club is confirmed. Early booking privileges and your founding expedition ledger are active.
      </p>

      <div style="background: #141720; border: 1px solid #262B37; border-radius: 8px; padding: 12px 16px; margin: 0 0 18px 0;">
        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
          <tr>
            <td style="color: #6B7280; padding: 5px 0;">Member Pass</td>
            <td style="color: #FFFFFF; font-weight: 700; font-family: monospace; text-align: right;">${passNumber}</td>
          </tr>
          <tr>
            <td style="color: #6B7280; padding: 5px 0;">Standing</td>
            <td style="color: #C9A86A; font-weight: 600; text-align: right;">Founding Member</td>
          </tr>
          <tr>
            <td style="color: #6B7280; padding: 5px 0;">Ledger Welcome Credit</td>
            <td style="color: #10B981; font-weight: 700; text-align: right;">₹5,000</td>
          </tr>
          ${
            wishlist
              ? `<tr>
                  <td style="color: #6B7280; padding: 5px 0;">Priority Circuit</td>
                  <td style="color: #D1D5DB; text-align: right; font-weight: 500;">${wishlist}</td>
                </tr>`
              : ""
          }
        </table>
      </div>

      <div style="text-align: center; margin-bottom: 18px;">
        <a href="${portalUrl}" style="display: inline-block; background: #C9A86A; color: #0C0E12; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; text-decoration: none; padding: 11px 22px; border-radius: 6px;">
          Access Member Room →
        </a>
      </div>

      <p style="font-size: 10px; color: #6B7280; text-align: center; line-height: 1.4; margin: 0;">
        ONE-X-DESTINY · Private Expeditions & Sanctuary Gatherings<br />
        Concierge WhatsApp: +91 98765 43210 · Strict Confidentiality
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"ONE-X Private Club" <${SMTP_USER}>`,
      to,
      subject: `[Accepted] Your ONE-X Private Club Invitation (Pass: ${passNumber})`,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send club invitation approval email:", err);
  }
}
