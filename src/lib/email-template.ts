import { supportPhone } from "@/lib/site";

/**
 * One X Destiny — transactional email design system.
 *
 * One shell, shared by every outbound email. Built on the brand's Paper
 * surface (globals.css `@theme`): square corners, hairline rules, a serif
 * display face, mono metadata. Dark mode maps onto the brand's own Night
 * surface rather than letting clients invert the palette themselves.
 *
 * Email-client constraints this encodes:
 * - Table layout + inline styles (Outlook's Word engine ignores most CSS).
 * - Webfonts load only in Apple Mail / iOS; Georgia is the fallback display
 *   face everywhere else, so hierarchy survives either way.
 * - `mso-line-height-rule: exactly` or Outlook inflates every line-height.
 */

export const palette = {
  cream: "#fff6ea",
  creamDeep: "#f2e6d7",
  paper: "#fffdf9",
  paperLine: "#e0d2c0",
  ink: "#27262d",
  inkSoft: "#3f3d45",
  inkMuted: "#65626e",
  crimson: "#c42746",
  crimsonDeep: "#b31e3c",
  night: "#27262d",
  nightDeep: "#1d1c22",
  nightLine: "#56535e",
  ivory: "#fff6ea",
  ivoryMuted: "#cfc5b9",
  /** Accessible crimson tint for night surfaces. */
  champagne: "#e55a73",
  positive: "#3f6b4a",
} as const;

const DISPLAY = `'Cormorant Garamond', Georgia, 'Times New Roman', serif`;
const SANS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;
const MONO = `'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, 'Courier New', monospace`;

/** Font stacks, for blocks built outside this file (the newsletter renderer). */
export const emailFonts = { display: DISPLAY, sans: SANS, mono: MONO } as const;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://onexdestiny.com";
const CONCIERGE_PHONE = supportPhone().display;
export const EMAIL_SITE_URL = SITE_URL;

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
   Three voices, deliberately far apart so hierarchy reads instantly:
   mono metadata (10px) · serif display (29px) · sans body (15px).      */

const T = {
  eyebrow: `font-family:${MONO};font-size:10px;line-height:1.4;mso-line-height-rule:exactly;letter-spacing:0.2em;text-transform:uppercase;font-weight:500;`,
  h1: `font-family:${DISPLAY};font-size:29px;line-height:1.22;mso-line-height-rule:exactly;letter-spacing:-0.01em;font-weight:400;`,
  lede: `font-family:${SANS};font-size:15px;line-height:1.65;mso-line-height-rule:exactly;font-weight:400;`,
  body: `font-family:${SANS};font-size:14px;line-height:1.7;mso-line-height-rule:exactly;font-weight:400;`,
  label: `font-family:${MONO};font-size:10px;line-height:1.5;mso-line-height-rule:exactly;letter-spacing:0.12em;text-transform:uppercase;font-weight:500;`,
  value: `font-family:${SANS};font-size:14px;line-height:1.5;mso-line-height-rule:exactly;font-weight:600;`,
  foot: `font-family:${SANS};font-size:11px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;`,
} as const;

/* ── Blocks ──────────────────────────────────────────────────────────── */

/** The Meridian: a crimson hairline carrying mono metadata. Opens the letter. */
export function meridian(label: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;">
  <tr><td style="border-top:1px solid ${palette.crimson};padding:0;font-size:0;line-height:0;" class="oxd-meridian">&nbsp;</td></tr>
  <tr><td style="padding:9px 0 0 0;"><span class="oxd-eyebrow" style="${T.eyebrow}color:${palette.crimsonDeep};">${escapeHtml(label)}</span></td></tr>
</table>`;
}

export function heading(text: string): string {
  return `<h1 class="oxd-h1" style="${T.h1}color:${palette.ink};margin:0 0 14px 0;">${escapeHtml(text)}</h1>`;
}

/** Opening paragraph. Slightly larger than body — carries the message. */
export function lede(html: string): string {
  return `<p class="oxd-body" style="${T.lede}color:${palette.inkSoft};margin:0 0 20px 0;">${html}</p>`;
}

export function paragraph(html: string): string {
  return `<p class="oxd-body" style="${T.body}color:${palette.inkSoft};margin:0 0 16px 0;">${html}</p>`;
}

export function rule(space = 28): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:${space}px 0;">
  <tr><td class="oxd-rule" style="border-top:1px solid ${palette.paperLine};font-size:0;line-height:0;">&nbsp;</td></tr>
</table>`;
}

export interface DataRow {
  label: string;
  value: string;
  /** Renders the value in the mono face — for references, codes, numbers. */
  mono?: boolean;
  /** Renders the value in crimson — for the single most important figure. */
  accent?: boolean;
}

/** A ledger of label/value pairs, separated by hairlines. No boxes. */
export function dataTable(rows: Array<DataRow | null | undefined>): string {
  const live = rows.filter((r): r is DataRow => Boolean(r && r.value));
  if (!live.length) return "";

  const body = live
    .map((row, i) => {
      const top = i === 0 ? "" : `border-top:1px solid ${palette.paperLine};`;
      const valueStyle = row.mono
        ? `font-family:${MONO};font-size:13px;letter-spacing:0.04em;font-weight:500;`
        : T.value;
      const color = row.accent ? palette.crimsonDeep : palette.ink;
      const valueClass = row.accent ? "oxd-accent" : "oxd-value";
      return `<tr>
    <td class="oxd-rule oxd-cell" width="40%" valign="top" style="${top}padding:11px 14px 11px 0;"><span class="oxd-label" style="${T.label}color:${palette.inkMuted};">${escapeHtml(row.label)}</span></td>
    <td class="oxd-rule oxd-cell" valign="top" style="${top}padding:11px 0;"><span class="${valueClass}" style="${valueStyle}color:${color};">${row.value}</span></td>
  </tr>`;
    })
    .join("\n");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px 0;border-top:1px solid ${palette.paperLine};border-bottom:1px solid ${palette.paperLine};" class="oxd-ledger">
${body}
</table>`;
}

/** Quoted or forwarded prose, set off by a crimson rule rather than a box. */
export function quote(label: string, html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px 0;">
  <tr>
    <td style="padding:0 0 0 18px;border-left:2px solid ${palette.crimson};" class="oxd-meridian">
      <p class="oxd-label" style="${T.label}color:${palette.inkMuted};margin:0 0 7px 0;">${escapeHtml(label)}</p>
      <p class="oxd-body" style="${T.body}color:${palette.inkSoft};margin:0;">${html}</p>
    </td>
  </tr>
</table>`;
}

/** A mono-labelled block of content. Used to group answers in digest mail. */
export function section(label: string, html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
  <tr><td style="padding:0 0 7px 0;"><span class="oxd-label" style="${T.label}color:${palette.inkMuted};">${escapeHtml(label)}</span></td></tr>
  <tr><td class="oxd-body" style="${T.body}color:${palette.ink};">${html}</td></tr>
</table>`;
}

/** Scannable list of short values. Chips are the only rounded element. */
export function chips(items: string[]): string {
  if (!items.length) return `<span style="color:${palette.inkMuted};">None given</span>`;
  return items
    .map(
      (item) =>
        `<span class="oxd-plate oxd-body" style="display:inline-block;background:${palette.cream};border:1px solid ${palette.paperLine};border-radius:999px;padding:4px 12px;margin:0 5px 6px 0;font-family:${SANS};font-size:13px;line-height:1.4;color:${palette.ink};">${escapeHtml(item)}</span>`
    )
    .join(" ");
}

/** The one-time code, set as a monospaced plate. */
export function codePlate(code: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
  <tr>
    <td align="center" bgcolor="${palette.cream}" class="oxd-plate" style="background:${palette.cream};border:1px solid ${palette.paperLine};padding:22px 16px;">
      <span class="oxd-code" style="font-family:${MONO};font-size:34px;line-height:1.1;mso-line-height-rule:exactly;letter-spacing:0.3em;text-indent:0.3em;font-weight:600;color:${palette.ink};">${escapeHtml(code)}</span>
    </td>
  </tr>
</table>`;
}

/**
 * Primary action. Padding on the <td> rather than the <a> so Outlook's Word
 * engine renders the full hit area.
 */
export function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;">
  <tr>
    <td bgcolor="${palette.ink}" class="oxd-btn" style="background:${palette.ink};">
      <a href="${escapeHtml(href)}" style="display:inline-block;padding:15px 30px;font-family:${MONO};font-size:11px;line-height:1;mso-line-height-rule:exactly;letter-spacing:0.14em;text-transform:uppercase;font-weight:500;color:${palette.cream};text-decoration:none;">${escapeHtml(label)}</a>
    </td>
  </tr>
</table>`;
}

/** Small print beneath the action — timings, caveats, contact. */
export function note(html: string): string {
  return `<p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:0 0 10px 0;">${html}</p>`;
}

/* ── Shell ───────────────────────────────────────────────────────────── */

export interface EmailShellOptions {
  /** Inbox preview line. Written, not derived — it is the first thing read. */
  preheader: string;
  /** Mono metadata opening the letter, e.g. "Concierge · Ticket OXD-1042". */
  eyebrow: string;
  title: string;
  /** Pre-rendered blocks. */
  content: string;
  /** Optional charcoal strip under the masthead, for ceremonial mail. */
  accentBand?: string;
  /** Replaces the default concierge sign-off line. */
  footerNote?: string;
  /** Marketing mail only: adds the reason line and an unsubscribe link to the footer. */
  unsubscribeUrl?: string;
}

const DARK_RULES = `
  .oxd-ground { background:${palette.nightDeep} !important; }
  .oxd-card { background:${palette.night} !important; border-color:${palette.nightLine} !important; }
  .oxd-h1, .oxd-value, .oxd-code { color:${palette.ivory} !important; }
  .oxd-body { color:${palette.ivoryMuted} !important; }
  .oxd-label, .oxd-foot { color:#9d98a6 !important; }
  .oxd-eyebrow, .oxd-accent { color:${palette.champagne} !important; }
  .oxd-meridian { border-color:${palette.champagne} !important; }
  .oxd-rule, .oxd-cell, .oxd-ledger { border-color:${palette.nightLine} !important; }
  .oxd-plate { background:${palette.nightDeep} !important; border-color:${palette.nightLine} !important; }
  .oxd-btn { background:${palette.ivory} !important; }
  .oxd-btn a { color:${palette.ink} !important; }
`;

export function renderEmail({
  preheader,
  eyebrow,
  title,
  content,
  accentBand,
  footerNote,
  unsubscribeUrl,
}: EmailShellOptions): string {
  const logoUrl = `${SITE_URL}/brand/logo-dark.png`;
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
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  body { margin:0; padding:0; width:100% !important; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
  img { border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
  a { text-decoration:none; }
  @media (prefers-color-scheme: dark) { ${DARK_RULES} }
  [data-ogsc] .oxd-ground { background:${palette.nightDeep} !important; }
  [data-ogsc] .oxd-card { background:${palette.night} !important; border-color:${palette.nightLine} !important; }
  [data-ogsc] .oxd-h1, [data-ogsc] .oxd-value, [data-ogsc] .oxd-code { color:${palette.ivory} !important; }
  [data-ogsc] .oxd-body { color:${palette.ivoryMuted} !important; }
  [data-ogsc] .oxd-label, [data-ogsc] .oxd-foot { color:#9d98a6 !important; }
  [data-ogsc] .oxd-eyebrow, [data-ogsc] .oxd-accent { color:${palette.champagne} !important; }
  [data-ogsc] .oxd-btn { background:${palette.ivory} !important; }
  [data-ogsc] .oxd-btn a { color:${palette.ink} !important; }
  @media only screen and (max-width:620px) {
    .oxd-pad { padding-left:24px !important; padding-right:24px !important; }
    .oxd-h1 { font-size:24px !important; }
    .oxd-code { font-size:28px !important; letter-spacing:0.22em !important; }
    .oxd-shell { width:100% !important; }
  }
</style>
</head>
<body class="oxd-ground" style="margin:0;padding:0;background:${palette.creamDeep};">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;color:transparent;">${escapeHtml(preheader)}${preheaderPad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="oxd-ground" style="background:${palette.creamDeep};">
  <tr>
    <td align="center" style="padding:32px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="oxd-shell" style="width:600px;max-width:600px;">

        <tr>
          <td bgcolor="${palette.cream}" style="background:${palette.cream};border:1px solid ${palette.paperLine};border-bottom:0;padding:26px 40px;" class="oxd-pad">
            <img src="${logoUrl}" alt="One X Destiny" width="146" height="55" style="display:block;width:146px;height:55px;" />
          </td>
        </tr>
${accentBand ? `
        <tr>
          <td bgcolor="${palette.ink}" style="background:${palette.ink};padding:13px 40px;" class="oxd-pad">
            <span style="${T.eyebrow}color:${palette.ivoryMuted};">${escapeHtml(accentBand)}</span>
          </td>
        </tr>` : ""}
        <tr>
          <td bgcolor="${palette.paper}" class="oxd-card oxd-pad" style="background:${palette.paper};border:1px solid ${palette.paperLine};border-top:0;padding:36px 40px 32px 40px;">
            ${meridian(eyebrow)}
            ${content}
          </td>
        </tr>

        <tr>
          <td class="oxd-pad" style="padding:20px 40px 0 40px;">
            <p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:0 0 5px 0;">${
              footerNote
                ? escapeHtml(footerNote)
                : `One X Destiny &middot; Curated expeditions and private club travel`
            }</p>
            <p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:0;">
              <a href="${SITE_URL}" style="color:${palette.inkMuted};text-decoration:underline;">onexdestiny.com</a>
${CONCIERGE_PHONE ? `              &nbsp;&middot;&nbsp; Concierge ${escapeHtml(CONCIERGE_PHONE)}\n` : ""}            </p>${
              unsubscribeUrl
                ? `
            <p class="oxd-foot" style="${T.foot}color:${palette.inkMuted};margin:10px 0 0 0;">You're getting this because you asked for letters from One X Destiny. <a href="${escapeHtml(unsubscribeUrl)}" style="color:${palette.inkMuted};text-decoration:underline;">Unsubscribe</a></p>`
                : ""
            }
          </td>
        </tr>

      </table>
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
