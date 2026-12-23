/**
 * The one place that hands an email to a provider. Today that's the SMTP mailbox
 * the sign-in codes use (SMTP_USER / SMTP_PASS). Swap the body of `deliver` to
 * move to Resend or another provider; nothing else changes.
 */
import nodemailer from "nodemailer";

const user = () => process.env.SMTP_USER || "";

export const mailReady = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

/** Where team alerts go. TEAM_EMAIL if set, else the sending mailbox itself. */
export const teamInbox = () => process.env.TEAM_EMAIL?.trim() || user();

export async function deliver(mail: { to: string; subject: string; html: string; text: string; headers?: Record<string, string> }): Promise<void> {
  if (!mailReady()) throw new Error("Email isn't set up (SMTP_USER and SMTP_PASS).");
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: { user: user(), pass: process.env.SMTP_PASS },
    connectionTimeout: 8000,
    socketTimeout: 10000,
  });
  await transporter.sendMail({ from: `"One X Destiny" <${user()}>`, to: mail.to, subject: mail.subject, html: mail.html, text: mail.text, headers: mail.headers });
}
