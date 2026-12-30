/**
 * What the live site still needs before it can do everything it was built for:
 * server settings that aren't filled in, and SQL files in docs/db that haven't run.
 * Names only: no value of any setting ever leaves the server.
 */
import type { PrismaClient } from "@prisma/client";

export type SetupItem = { name: string; ok: boolean; detail: string };

const has = (...names: string[]) => names.every((n) => !!process.env[n]?.trim());
const any = (...names: string[]) => names.some((n) => !!process.env[n]?.trim());

/** Each SQL file and the tables it creates. A file counts as run when all its tables exist. */
export const SQL_FILES: { file: string; tables: string[]; until: string }[] = [
  { file: "2026-12-17-add-missing-tables.sql", tables: ["Invoice", "Review", "Newsletter", "IdempotencyKey", "Visit"], until: "invoices, reviews, newsletters and campaign links fail" },
  { file: "2026-12-17-add-document-tables.sql", tables: ["TravellerDocument", "DocumentFile", "DocumentRequest"], until: "passports can't be uploaded" },
  { file: "2026-12-23-add-email-log.sql", tables: ["EmailMessage"], until: "emails aren't logged or retried" },
  { file: "2026-12-23-add-saved-passports.sql", tables: ["SavedPassport"], until: "saved passports don't work" },
  { file: "2026-12-23-add-visas.sql", tables: ["TravellerVisa", "VisaFile"], until: "visas don't work" },
  { file: "2026-12-24-add-app-sessions.sql", tables: ["AppSession"], until: "app guests sign in again every 7 days" },
  { file: "2026-12-24-add-notifications.sql", tables: ["PushDevice", "PushChoices", "PushMessage", "LookedTrip"], until: "the app sends no notifications" },
  { file: "2026-12-30-add-rate-counter.sql", tables: ["RateCounter"], until: "sign-in limits reset across servers" },
  { file: "2026-12-30-add-suppliers.sql", tables: ["Supplier", "DepartureCost", "DepartureHost"], until: "suppliers, trip costs and hosts can't be saved" },
  { file: "2026-12-30-add-host-links.sql", tables: ["HostLink"], until: "hosts can't be sent their private trip page" },
  { file: "2026-12-30-add-staff-totp.sql", tables: ["StaffTotp"], until: "staff can't turn on two-step sign-in" },
  { file: "2026-12-30-add-funnel.sql", tables: ["FunnelDay"], until: "the dashboard can't count trip page views and checkouts" },
  { file: "2026-12-30-add-payment-shares.sql", tables: ["PaymentShare"], until: "groups can't split a booking's payment" },
  { file: "2026-12-30-add-staff-log.sql", tables: ["StaffAction", "StaffSignOut"], until: "staff changes aren't logged and Sign out everywhere does nothing" },
];

export function settingsItems(): SetupItem[] {
  return [
    { name: "Daily jobs key", ok: has("CRON_SECRET"), detail: has("CRON_SECRET") ? "Passport clean-up, reminders and reviews run daily" : "Set CRON_SECRET, or none of the daily jobs run" },
    { name: "Passport key", ok: has("PII_KEY"), detail: has("PII_KEY") ? "Keep a safe copy: passports can't be read without it" : "Set PII_KEY, or passports can't be stored" },
    { name: "Email sending", ok: any("RESEND_API_KEY") || has("SMTP_USER", "SMTP_PASS"), detail: any("RESEND_API_KEY") ? "Resend" : has("SMTP_USER", "SMTP_PASS") ? "Mail account (SMTP)" : "Set SMTP or Resend, or no email goes out" },
    { name: "Photo storage", ok: has("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"), detail: "Cloudflare R2, for photos the team uploads" },
    {
      name: "Company details on invoices",
      ok: any("COMPANY_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_LEGAL_NAME") && any("COMPANY_GSTIN", "NEXT_PUBLIC_COMPANY_GSTIN"),
      detail: "Legal name and GSTIN; without them invoices are receipts, not tax invoices",
    },
    { name: "Grievance officer", ok: has("NEXT_PUBLIC_GRIEVANCE_OFFICER"), detail: "Name shown on the privacy page, as the e-commerce rules ask" },
    { name: "Support email", ok: has("NEXT_PUBLIC_COMPANY_EMAIL"), detail: "Shown in the footer and privacy page" },
    {
      name: "TCS on trips abroad",
      ok: false,
      detail: "Not collected yet. Once a CA confirms the rate and how GST applies, docs/TCS_PLAN.md lists what to switch on",
    },
  ];
}

export async function sqlItems(prisma: PrismaClient): Promise<SetupItem[]> {
  const rows = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()`;
  const present = new Set(rows.map((r) => r.table_name));
  const superAdmins = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
  const owner: SetupItem = {
    name: "A super admin",
    ok: superAdmins > 0,
    detail: superAdmins > 0 ? "Refunds, exports and newsletter sends are theirs" : "Until there is one, every CRM login can refund, export and send newsletters",
  };
  return [owner, ...SQL_FILES.map(({ file, tables, until }) => {
    const missing = tables.filter((t) => !present.has(t));
    return { name: file, ok: missing.length === 0, detail: missing.length === 0 ? "Run" : `Not run yet: until it is, ${until}` };
  })];
}
