import { SITE, supportPhone } from "@/lib/site";
import { EMAIL_HEADLINES } from "@/lib/email-headlines";

/**
 * One X Destiny: the email design system. One shell for every email.
 *
 * Light and warm: a white card on warm sand, the brand's DM Sans set bold for
 * headlines, a cream summary card, a rounded crimson button, and an optional
 * drawing on top. Built to survive a mail app darkening it: the logo carries a
 * thin cream outline, colours stay mid-tone, and Apple Mail gets a real dark
 * palette through prefers-color-scheme.
 *
 * Email-client constraints this encodes:
 * - Table layout + inline styles (Outlook's Word engine ignores most CSS).
 * - DM Sans loads in Apple Mail and iOS; elsewhere Helvetica/Arial carry the
 *   same weights, so hierarchy survives either way.
 * - Every image has width, height and alt text, so a blocked picture leaves
 *   the email readable, and the brand name still shows.
 */

export const palette = {
  sand: "#f4ece2",
  cream: "#fff6ea",
  creamDeep: "#f2e6d7",
  paper: "#ffffff",
  paperLine: "#eadfd1",
  ink: "#27262d",
  inkSoft: "#46444d",
  inkMuted: "#5f5b68",
  crimson: "#c42746",
  crimsonDeep: "#b31e3c",
  /** Headlines: a touch lighter than crimson so it reads on a darkened card too. */
  headline: "#d4395c",
  blush: "#f7c9d1",
  night: "#27262d",
  nightDeep: "#1d1c22",
  nightLine: "#46444d",
  ivory: "#fff6ea",
  ivoryMuted: "#d6ccc0",
  champagne: "#e55a73",
  positive: "#3f6b4a",
} as const;

// DM Sans where the mail app loads web fonts (Apple Mail, iOS Mail). Gmail on the
// web only offers its own Google Sans and Roboto, and the Android app uses Roboto,
// so those come next rather than a plain Arial.
const SANS = `'DM Sans', 'Google Sans', Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
const DISPLAY = SANS;
const MONO = `ui-monospace, SFMono-Regular, Menlo, Consolas, 'Courier New', monospace`;

/** Font stacks, for blocks built outside this file (the newsletter renderer). */
export const emailFonts = { display: DISPLAY, sans: SANS, mono: MONO } as const;

/** Where pictures load from: the live deployment, so they work before the custom domain does. */
const ASSET_URL = (() => {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host ? `https://${host}` : process.env.NEXT_PUBLIC_SITE_URL || "https://onexdestiny.vercel.app";
})();
const SITE_URL = ASSET_URL;
const CONCIERGE_PHONE = supportPhone();
export const EMAIL_SITE_URL = SITE_URL;

/**
 * The drawings emails can open with. Files live in /public/email, drawn at twice
 * the size they show, with a cream edge so they read when a mail app darkens
 * the email. They float on the card: no box behind them.
 */
export const EMAIL_ART = {
  settingOff: { file: "setting-off.png", width: 460, alt: "A traveller with a suitcase walks a winding road towards a red gate" },
  passport: { file: "passport.png", width: 280, alt: "A hand holding up a red passport beside a stamped page" },
  boardingPass: { file: "boarding-pass.png", width: 230, alt: "A boarding pass" },
  suitcase: { file: "suitcase.png", width: 144, alt: "A red suitcase with travel stickers" },
  plane: { file: "plane.png", width: 232, alt: "A plane looping into the sky" },
} as const;
export type EmailArt = keyof typeof EMAIL_ART;

/**
 * Heroes: one picture holding the colour block, logo, headline and a drawing
 * chosen for the moment (the bird only for moments with feeling).
 * Its curved bottom is see-through, so the card shows below in light and dark.
 * The alt text carries the logo name and the headline, for blocked pictures.
 */
export const EMAIL_HEROES = {
  booked: { file: "booked.png", headline: "You're going", bg: "#f3b94a" },
  visa: { file: "visa.png", headline: "Your visa is ready", bg: "#9cc3a5" },
  documents: { file: "h-documents.png", headline: "Your travel documents", bg: "#f4b6c2" },
  still_needed: { file: "h-still-needed.png", headline: "Still needed for your trip", bg: "#f4b6c2" },
  fix: { file: "h-fix.png", headline: "One thing to fix", bg: "#f4b6c2" },
  three_days: { file: "h-three-days.png", headline: "Three days to go", bg: "#f8d9a0" },
  refund: { file: "h-refund.png", headline: "Part of your payment is coming back", bg: "#e9d8c3" },
  cancelled: { file: "h-cancelled.png", headline: "Your booking is cancelled", bg: "#e9d8c3" },
  code: { file: "h-code.png", headline: "Your verification code", bg: "#f2e6d7" },
  request: { file: "h-request.png", headline: "We have your request", bg: "#f4b6c2" },
  request_closed: { file: "h-request-closed.png", headline: "This request is now closed", bg: "#f4b6c2" },
  review: { file: "h-review.png", headline: "How was your trip?", bg: "#a9d2da" },
  membership: { file: "h-membership.png", headline: "Your membership is confirmed", bg: "#f3b94a" },
} as const;
export type EmailHero = keyof typeof EMAIL_HEROES;

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escapes, then preserves author line breaks as <br>. For user-written prose. */
export function escapeMultiline(value: unknown): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br />");
}

/* ── Type scale ──────────────────────────────────────────────────────────
   One family, set apart by size and weight: a bold 30px headline, a 16px
   lede, 15px body, 13px labels. No tracked capitals.                     */

const T = {
  eyebrow: `font-family:${SANS};font-size:13px;line-height:1.4;mso-line-height-rule:exactly;font-weight:600;`,
  h1: `font-family:${DISPLAY};font-size:30px;line-height:1.15;mso-line-height-rule:exactly;letter-spacing:-0.02em;font-weight:700;`,
  lede: `font-family:${SANS};font-size:16px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;`,
  body: `font-family:${SANS};font-size:15px;line-height:1.65;mso-line-height-rule:exactly;font-weight:400;`,
  label: `font-family:${SANS};font-size:13px;line-height:1.45;mso-line-height-rule:exactly;font-weight:400;`,
  value: `font-family:${SANS};font-size:15px;line-height:1.45;mso-line-height-rule:exactly;font-weight:600;`,
  foot: `font-family:${SANS};font-size:12px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;`,
} as const;

/* ── Blocks ──────────────────────────────────────────────────────────── */

/** A small crimson label above the headline. */
export function meridian(label: string): string {
  return `<p class="oxd-eyebrow" style="${T.eyebrow}color:${palette.inkSoft};margin:0 0 10px 0;">${escapeHtml(label)}</p>`;
}

/**
 * The headline. Fixed ones are pictures drawn in DM Sans Bold, because Gmail
 * shows only its own fonts; the alt text carries the same words in the same
 * colour and size, so a blocked picture still reads as the headline. Anything
 * else is live text in the same style.
 */
export function heading(text: string): string {
  const art = EMAIL_HEADLINES[text];
  const style = `${T.h1}color:${palette.headline};margin:0 0 14px 0;`;
  if (!art) return `<h1 class="oxd-h1" style="${style}">${escapeHtml(text)}</h1>`;
  // Marked so renderEmail can lift it into a colour-block hero when one exists.
  return `<!--oxd-h1:${encodeURIComponent(text)}--><h1 style="${style}"><img src="${ASSET_URL}/email/h/${art.file}" width="${art.width}" height="${art.height}" alt="${escapeHtml(text)}" style="display:block;border:0;width:${art.width}px;max-width:100%;height:auto;${T.h1}color:${palette.headline};" /></h1><!--/oxd-h1-->`;
}

/** Opening paragraph. Slightly larger than body: it carries the message. */
export function lede(html: string): string {
  return `<p class="oxd-body" style="${T.lede}color:${palette.inkSoft};margin:0 0 22px 0;">${html}</p>`;
}

export function paragraph(html: string): string {
  return `<p class="oxd-body" style="${T.body}color:${palette.inkSoft};margin:0 0 16px 0;">${html}</p>`;
}

export function rule(space = 28): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:${space}px 0;">
  <tr><td class="oxd-rule" style="border-top:1px solid ${palette.paperLine};font-size:0;line-height:0;">&nbsp;</td></tr>
</table>`;
}

export interface DataRow {
  label: string;
  value: string;
  /** References and codes: tabular figures, a touch of spacing. */
  mono?: boolean;
  /** Crimson, for the single most important figure. */
  accent?: boolean;
}

/** The summary card: label on the left, value on the right, on cream. */
export function dataTable(rows: Array<DataRow | null | undefined>): string {
  const live = rows.filter((r): r is DataRow => Boolean(r && r.value));
  if (!live.length) return "";

  const body = live
    .map((row, i) => {
      const top = i === 0 ? "" : `border-top:1px solid ${palette.paperLine};`;
      const valueStyle = row.mono ? `${T.value}letter-spacing:0.02em;font-variant-numeric:tabular-nums;` : T.value;
      const color = row.accent ? palette.crimsonDeep : palette.ink;
      const valueClass = row.accent ? "oxd-accent" : "oxd-value";
      return `<tr>
    <td class="oxd-rule oxd-cell" valign="top" style="${top}padding:12px 12px 12px 0;text-align:left;"><span class="oxd-label" style="${T.label}color:${palette.inkMuted};">${escapeHtml(row.label)}</span></td>
    <td class="oxd-rule oxd-cell" valign="top" align="right" style="${top}padding:12px 0;text-align:right;"><span class="${valueClass}" style="${valueStyle}color:${color};">${row.value}</span></td>
  </tr>`;
    })
    .join("\n");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 26px 0;">
  <tr><td class="oxd-plate" width="100%" bgcolor="${palette.cream}" style="width:100%;background:${palette.cream};border-radius:16px;padding:6px 20px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
${body}
    </table>
  </td></tr>
</table>`;
}

/**
 * The booking facts as a boarding pass: the trip on top, a torn-ticket line,
 * then the details in two columns.
 */
export function passCard(title: string, fields: Array<DataRow | null | undefined>, label = "Your trip"): string {
  const live = fields.filter((r): r is DataRow => Boolean(r && r.value));
  const cell = (row: DataRow | undefined, span = false) =>
    row
      ? `<td class="oxd-cell" ${span ? 'colspan="2"' : 'width="50%"'} valign="top" style="${span ? "" : "width:50%;"}vertical-align:top;padding:0 8px 14px 0;text-align:left;">
          <p class="oxd-label" style="${T.label}font-size:12px;color:${palette.inkMuted};margin:0 0 2px 0;">${escapeHtml(row.label)}</p>
          <p class="${row.accent ? "oxd-accent" : "oxd-value"}" style="${T.value}font-size:15px;${row.mono ? "letter-spacing:0.01em;font-variant-numeric:tabular-nums;" : ""}color:${row.accent ? palette.crimsonDeep : palette.ink};margin:0;">${row.value}</p>
        </td>`
      : `<td width="50%" style="width:50%;">&nbsp;</td>`;
  // Short facts sit two to a row; references take a row of their own so they never break.
  const pairs: string[] = [];
  const wide = (r: DataRow) => Boolean(r.mono) || r.value.replace(/&[a-z#0-9]+;/gi, "x").length > 13;
  const short = live.filter((r) => !wide(r));
  for (const r of live.filter((r) => wide(r) && !r.mono)) pairs.push(`<tr>${cell(r, true)}</tr>`);
  for (let i = 0; i < short.length; i += 2) pairs.push(`<tr>${cell(short[i])}${cell(short[i + 1])}</tr>`);
  for (const r of live.filter((r) => r.mono)) pairs.push(`<tr>${cell(r, true)}</tr>`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 26px 0;">
  <tr><td class="oxd-plate" width="100%" bgcolor="${palette.cream}" style="width:100%;background:${palette.cream};border-radius:18px;text-align:left;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
      <tr><td style="padding:18px 20px 14px 20px;text-align:left;">
        <p class="oxd-label" style="${T.label}font-size:12px;color:${palette.inkMuted};margin:0 0 4px 0;">${escapeHtml(label)}</p>
        <p class="oxd-value" style="font-family:${SANS};font-size:19px;line-height:1.3;font-weight:700;letter-spacing:-0.01em;color:${palette.ink};margin:0;">${escapeHtml(title)}</p>
      </td></tr>
      <tr><td style="padding:0 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;"><tr><td class="oxd-rule" style="border-top:2px dashed ${palette.paperLine};font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
      <tr><td style="padding:16px 20px 2px 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">${pairs.join("")}</table>
      </td></tr>
    </table>
  </td></tr>
</table>`;
}

/** Quoted or forwarded prose, on cream with a crimson edge. */
export function quote(label: string, html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 26px 0;">
  <tr>
    <td class="oxd-plate" bgcolor="${palette.cream}" style="background:${palette.cream};border-radius:16px;padding:16px 20px;text-align:left;">
      <p class="oxd-label" style="${T.label}color:${palette.inkMuted};margin:0 0 6px 0;">${escapeHtml(label)}</p>
      <p class="oxd-body" style="${T.body}color:${palette.ink};margin:0;">${html}</p>
    </td>
  </tr>
</table>`;
}

/** A labelled block of content. Used to group answers in digest mail. */
export function section(label: string, html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 20px 0;">
  <tr><td style="padding:0 0 6px 0;text-align:left;"><span class="oxd-label" style="${T.label}font-weight:600;color:${palette.inkMuted};">${escapeHtml(label)}</span></td></tr>
  <tr><td class="oxd-body" style="${T.body}color:${palette.ink};text-align:left;">${html}</td></tr>
</table>`;
}

/** Scannable list of short values. */
export function chips(items: string[]): string {
  if (!items.length) return `<span style="color:${palette.inkMuted};">None given</span>`;
  return items
    .map(
      (item) =>
        `<span class="oxd-plate oxd-body" style="display:inline-block;background:${palette.cream};border-radius:999px;padding:5px 12px;margin:0 6px 6px 0;font-family:${SANS};font-size:13px;line-height:1.4;color:${palette.ink};">${escapeHtml(item)}</span>`
    )
    .join(" ");
}

/** The one-time code, large and spaced, on cream. */
export function codePlate(code: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 22px 0;">
  <tr>
    <td align="center" width="100%" bgcolor="${palette.cream}" class="oxd-plate" style="width:100%;text-align:center;background:${palette.cream};border-radius:16px;padding:22px 16px;">
      <span class="oxd-code" style="font-family:${SANS};font-size:36px;line-height:1.1;mso-line-height-rule:exactly;letter-spacing:0.22em;text-indent:0.22em;font-weight:700;font-variant-numeric:tabular-nums;color:${palette.ink};">${escapeHtml(code)}</span>
    </td>
  </tr>
</table>`;
}

/**
 * The main action: a rounded crimson button. Padding sits on the link and the
 * colour on the cell, so the whole shape is tappable everywhere, Outlook too.
 */
export function button(href: string, label: string, center = false): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${center ? 'align="center" ' : ""}style="margin:0 ${center ? "auto" : "0"} 26px ${center ? "auto" : "0"};">
  <tr>
    <td bgcolor="${palette.crimson}" class="oxd-btn" style="background:${palette.crimson};border-radius:999px;">
      <a href="${escapeHtml(href)}" style="display:inline-block;padding:15px 30px;font-family:${SANS};font-size:15px;line-height:1;mso-line-height-rule:exactly;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(label)}&nbsp;&rarr;</a>
    </td>
  </tr>
</table>`;
}

/** Small print beneath the action: timings, caveats, contact. */
export function note(html: string): string {
  return `<p class="oxd-foot" style="${T.foot}font-size:13px;color:${palette.inkMuted};margin:0 0 10px 0;">${html}</p>`;
}

/* ── Shell ───────────────────────────────────────────────────────────── */

export interface EmailShellOptions {
  /** Inbox preview line. Written, not derived: it is the first thing read. */
  preheader: string;
  /** A short crimson label above the headline, e.g. "Booking confirmed". */
  eyebrow: string;
  title: string;
  /** Pre-rendered blocks. */
  content: string;
  /** A drawing across the top of the card. */
  art?: EmailArt;
  /** A colour block with logo, headline and the bird. Replaces the logo row, the drawing and the eyebrow; leave heading() out of content. */
  hero?: EmailHero;
  /** A short line under the logo, for ceremonial mail. */
  accentBand?: string;
  /** Replaces the default sign-off line. */
  footerNote?: string;
  /** Marketing mail only: adds the reason line and an unsubscribe link to the footer. */
  unsubscribeUrl?: string;
}

const DARK_RULES = `
  .oxd-ground { background:${palette.nightDeep} !important; }
  .oxd-card { background:${palette.night} !important; }
  .oxd-value, .oxd-code { color:${palette.ivory} !important; }
  .oxd-h1 { color:${palette.headline} !important; }
  .oxd-body { color:${palette.ivoryMuted} !important; }
  .oxd-label, .oxd-foot, .oxd-foot a { color:#a9a3b1 !important; }
  .oxd-eyebrow { color:${palette.ivoryMuted} !important; }
  .oxd-accent { color:${palette.champagne} !important; }
  .oxd-rule, .oxd-cell { border-color:${palette.nightLine} !important; }
  .oxd-plate { background:${palette.nightDeep} !important; }
`;

export function renderEmail({ preheader, eyebrow, title, content, art, hero, accentBand, footerNote, unsubscribeUrl }: EmailShellOptions): string {
  const logoUrl = `${ASSET_URL}/brand/email-logo.png`;
  // A fixed headline with a colour block becomes the hero: the block carries the
  // logo and the headline, so the headline is lifted out of the content.
  const marked = /<!--oxd-h1:([^>]*?)-->[\s\S]*?<!--\/oxd-h1-->/.exec(content);
  const auto = marked ? (Object.keys(EMAIL_HEROES) as EmailHero[]).find((k) => EMAIL_HEROES[k].headline === decodeURIComponent(marked[1])) : undefined;
  const key = hero ?? auto;
  const top = key ? EMAIL_HEROES[key] : null;
  if (top && marked) content = content.replace(marked[0], "");
  // Under a hero the email reads centred, like the block above it.
  if (top) content = content.replace(/<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px 0;">/g, '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 26px auto;">');
  const picture = art && !top ? EMAIL_ART[art] : null;
  // Pads the preview line so Gmail does not trail body copy after it.
  const preheaderPad = "&#8199;&#65279;&nbsp;".repeat(60);

  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light dark" />
<meta name="supported-color-schemes" content="light dark" />
<title>${escapeHtml(title)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&display=swap" rel="stylesheet" />
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  body { margin:0; padding:0; width:100% !important; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
  img { border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
  a { text-decoration:none; }
  @media (prefers-color-scheme: dark) { ${DARK_RULES} }
  [data-ogsc] .oxd-value, [data-ogsc] .oxd-code { color:${palette.ivory} !important; }
  [data-ogsc] .oxd-h1 { color:${palette.headline} !important; }
  [data-ogsc] .oxd-body { color:${palette.ivoryMuted} !important; }
  [data-ogsc] .oxd-eyebrow { color:${palette.ivoryMuted} !important; }
  [data-ogsc] .oxd-accent { color:${palette.champagne} !important; }
  @media only screen and (max-width:620px) {
    .oxd-pad { padding-left:22px !important; padding-right:22px !important; }
    .oxd-h1 { font-size:26px !important; }
    .oxd-code { font-size:30px !important; letter-spacing:0.16em !important; }
    .oxd-shell { width:100% !important; }
    .oxd-art { padding-left:12px !important; padding-right:12px !important; }
  }
</style>
</head>
<body class="oxd-ground" style="margin:0;padding:0;background:${palette.sand};">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;color:transparent;">${escapeHtml(preheader)}${preheaderPad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="oxd-ground" bgcolor="${palette.sand}" style="background:${palette.sand};">
  <tr>
    <td align="center" style="padding:24px 12px 36px 12px;">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="oxd-shell" style="width:100%;max-width:600px;">
        <tr>
          <td bgcolor="${palette.paper}" class="oxd-card" style="background:${palette.paper};border-radius:24px;overflow:hidden;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${
              top
                ? `
              <tr>
                <td style="padding:0;font-size:0;line-height:0;">
                  <a href="${SITE_URL}" style="text-decoration:none;"><img src="${ASSET_URL}/email/hero/${top.file}" alt="${escapeHtml(`One X Destiny. ${top.headline}`)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:24px 24px 0 0;${T.h1}text-align:center;color:${palette.ink};" /></a>
                </td>
              </tr>`
                : `
              <tr>
                <td class="oxd-pad" style="padding:26px 36px ${picture ? "18px" : "6px"} 36px;">
                  <a href="${SITE_URL}" style="text-decoration:none;"><img src="${logoUrl}" alt="One X Destiny" width="150" height="46" style="display:block;width:150px;height:46px;font-family:${SANS};font-size:18px;font-weight:700;color:${palette.ink};" /></a>${
                    accentBand ? `\n                  <p class="oxd-label" style="${T.label}color:${palette.inkMuted};margin:10px 0 0 0;">${escapeHtml(accentBand)}</p>` : ""
                  }
                </td>
              </tr>`
            }${
                picture
                  ? `
              <tr>
                <td class="oxd-art" align="center" style="padding:4px 24px 0 24px;">
                  <img src="${ASSET_URL}/email/${picture.file}" alt="${escapeHtml(picture.alt)}" width="${picture.width}" style="display:block;margin:0 auto;width:100%;max-width:${picture.width}px;height:auto;border:0;font-family:${SANS};font-size:13px;color:${palette.inkMuted};" />
                </td>
              </tr>`
                  : ""
              }
              <tr>
                <td class="oxd-pad" style="padding:${top ? "8px" : "26px"} 36px 12px 36px;${top ? "text-align:center;" : ""}">
                  ${top ? "" : meridian(eyebrow)}
                  ${content}
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td class="oxd-pad" align="center" style="padding:24px 36px 0 36px;">
            <p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:0 0 6px 0;">${
              footerNote ? escapeHtml(footerNote) : `One X Destiny &middot; Curated expeditions and private club travel`
            }</p>
            <p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:0 0 6px 0;">${escapeHtml(SITE.office.lines.join(", "))}</p>
            <p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:0;">
              <a href="tel:${CONCIERGE_PHONE.e164}" style="color:${palette.inkMuted};text-decoration:none;">${escapeHtml(CONCIERGE_PHONE.display)}</a>
              &nbsp;&middot;&nbsp;
              <a href="${SITE_URL}" style="color:${palette.inkMuted};text-decoration:underline;">${escapeHtml(SITE_URL.replace(/^https?:\/\//, ""))}</a>
            </p>${
              unsubscribeUrl
                ? `
            <p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:12px 0 0 0;">You're getting this because you asked for letters from One X Destiny. <a href="${escapeHtml(unsubscribeUrl)}" style="color:${palette.inkMuted};text-decoration:underline;">Unsubscribe</a></p>`
                : ""
            }
          </td>
        </tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>`;
}

/** Joins plain-text lines, collapsing runs of blanks. Pairs with every HTML body. */
export function plainText(lines: Array<string | null | undefined | false>): string {
  return lines
    .filter((l) => l !== null && l !== undefined && l !== false)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
