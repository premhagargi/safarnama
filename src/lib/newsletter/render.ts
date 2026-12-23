/**
 * Newsletter blocks → email HTML and plain text.
 *
 * Built on the transactional email shell (src/lib/email-template.ts): table
 * layout, inline styles, Outlook-safe buttons, a dark-mode palette. Pure
 * functions with no server imports, so the editor renders the exact same
 * HTML for its live preview that the reader receives.
 */
import { allTrips, isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import { thumb } from "@/data/media";
import type { Trip } from "@/data/types";
import { EMAIL_SITE_URL, emailFonts as F, escapeHtml, palette, plainText, renderEmail, rule } from "@/lib/email-template";
import { isSafeImage, isSafeLink, mergeTags, type NewsletterBlock } from "./blocks";

export type RenderInput = { subject: string; preheader: string; blocks: NewsletterBlock[] };
export type RenderOptions = {
  reader?: { firstName?: string | null };
  /** Absolute unsubscribe link for this reader. The footer always carries one in marketing mail. */
  unsubscribeUrl: string;
  /** Base for site-relative images and trip links. The editor passes its own origin. */
  siteUrl?: string;
  /** For "next departure"; defaults to now. */
  now?: Date;
};

const CONTENT_WIDTH = 520;

const S = {
  h1: `font-family:${F.display};font-size:30px;line-height:1.15;mso-line-height-rule:exactly;letter-spacing:-0.02em;font-weight:700;color:${palette.ink};margin:0 0 14px 0;`,
  h2: `font-family:${F.display};font-size:21px;line-height:1.25;mso-line-height-rule:exactly;letter-spacing:-0.01em;font-weight:700;color:${palette.ink};margin:0 0 10px 0;`,
  body: `font-family:${F.sans};font-size:15px;line-height:1.7;mso-line-height-rule:exactly;color:${palette.inkSoft};margin:0 0 16px 0;`,
  caption: `font-family:${F.sans};font-size:12px;line-height:1.5;mso-line-height-rule:exactly;color:${palette.inkMuted};margin:8px 0 0 0;`,
  meta: `font-family:${F.sans};font-size:13px;line-height:1.5;mso-line-height-rule:exactly;font-weight:600;color:${palette.inkMuted};`,
  link: `color:${palette.crimsonDeep};text-decoration:underline;`,
};

function absolute(url: string, base: string): string {
  return url.startsWith("/") ? `${base.replace(/\/+$/, "")}${url}` : url;
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export function findTrip(slug: string): Trip | undefined {
  return allTrips().find((t) => t.slug === slug);
}

/* ── Inline text ─────────────────────────────────────────────────────── */

const unescapeHtml = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Escape, then apply the editor's light formatting. Unsafe links stay as plain text. */
export function inlineHtml(raw: string): string {
  let s = escapeHtml(raw);
  s = s.replace(/\[([^\]\n]{1,200})\]\(([^)\s]{1,2000})\)/g, (whole, label: string, url: string) =>
    isSafeLink(unescapeHtml(url)) ? `<a href="${url}" style="${S.link}">${label}</a>` : whole
  );
  s = s.replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>");
  return s;
}

function inlineText(raw: string): string {
  return raw
    .replace(/\[([^\]\n]{1,200})\]\(([^)\s]{1,2000})\)/g, (whole, label: string, url: string) =>
      isSafeLink(url) ? `${label} (${url})` : whole
    )
    .replace(/\*\*([^*\n]+?)\*\*/g, "$1")
    .replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, "$1$2");
}

function paragraphs(raw: string): string[] {
  return raw
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/* ── Blocks ──────────────────────────────────────────────────────────── */

function buttonHtml(href: string, label: string, tone: "solid" | "outline", align: "left" | "center"): string {
  const solid = tone === "solid";
  const bg = solid ? palette.crimson : palette.paper;
  const fg = solid ? "#ffffff" : palette.ink;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${align === "center" ? 'align="center" ' : ""}style="margin:4px ${align === "center" ? "auto" : "0"} 26px ${align === "center" ? "auto" : "0"};">
  <tr>
    <td bgcolor="${bg}" class="${solid ? "oxd-btn" : "oxd-rule"}" style="background:${bg};border-radius:999px;${solid ? "" : `border:1.5px solid ${palette.ink};`}">
      <a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 28px;font-family:${F.sans};font-size:15px;line-height:1;mso-line-height-rule:exactly;font-weight:700;color:${fg};text-decoration:none;border-radius:999px;">${escapeHtml(label)}</a>
    </td>
  </tr>
</table>`;
}

function tripCard(trip: Trip, note: string, base: string, now: Date): string {
  const href = absolute(tripPath(trip), base);
  const img = thumb(trip.destination, "landscape", 1280);
  const price = priceFrom(trip);
  const next = nextDeparture(trip);
  const facts = [
    `${trip.days} days`,
    price ? `From ${inr(price)}` : null,
    isOwnWay(trip) ? "Any dates" : next && new Date(`${next.departure.start}T00:00:00Z`) >= now ? `Next ${shortDate(next.departure.start)}` : null,
  ]
    .filter(Boolean)
    .join(" &middot; ");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="oxd-plate" bgcolor="${palette.cream}" style="margin:4px 0 26px 0;background:${palette.cream};border-radius:16px;overflow:hidden;">
  ${
    img
      ? `<tr><td style="padding:0;font-size:0;line-height:0;"><a href="${escapeHtml(href)}"><img src="${escapeHtml(absolute(img, base))}" width="${CONTENT_WIDTH}" alt="${escapeHtml(trip.name)}" style="display:block;width:100%;max-width:${CONTENT_WIDTH}px;height:auto;border:0;border-radius:16px 16px 0 0;" /></a></td></tr>`
      : ""
  }
  <tr>
    <td style="padding:20px 22px 22px 22px;">
      <p class="oxd-label" style="${S.meta}margin:0 0 8px 0;">${facts}</p>
      <h2 class="oxd-h1" style="${S.h2}">${escapeHtml(trip.name)}</h2>
      <p class="oxd-body" style="${S.body}margin:0 0 18px 0;">${escapeHtml(note.trim() || trip.subline)}</p>
      <a href="${escapeHtml(href)}" style="font-family:${F.sans};font-size:15px;font-weight:700;color:${palette.crimsonDeep};text-decoration:none;">See the trip &rarr;</a>
    </td>
  </tr>
</table>`;
}

function blockHtml(b: NewsletterBlock, o: Required<Pick<RenderOptions, "siteUrl" | "now">> & RenderOptions): string {
  const reader = o.reader ?? {};
  switch (b.type) {
    case "heading": {
      const text = escapeHtml(mergeTags(b.text, reader));
      return b.size === "large" ? `<h1 class="oxd-h1" style="${S.h1}">${text}</h1>` : `<h2 class="oxd-h1" style="${S.h2}">${text}</h2>`;
    }
    case "text":
      return paragraphs(mergeTags(b.text, reader))
        .map((p) => `<p class="oxd-body" style="${S.body}">${inlineHtml(p).replace(/\r?\n/g, "<br />")}</p>`)
        .join("\n");
    case "image": {
      if (!b.src || !isSafeImage(b.src)) return "";
      const img = `<img src="${escapeHtml(absolute(b.src, o.siteUrl))}" width="${CONTENT_WIDTH}" alt="${escapeHtml(b.alt)}" style="display:block;width:100%;max-width:${CONTENT_WIDTH}px;height:auto;border:0;" />`;
      const linked = b.href && isSafeLink(b.href) ? `<a href="${escapeHtml(b.href)}">${img}</a>` : img;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 24px 0;">
  <tr><td style="padding:0;">${linked}${b.caption.trim() ? `<p class="oxd-foot" style="${S.caption}">${escapeHtml(b.caption)}</p>` : ""}</td></tr>
</table>`;
    }
    case "button":
      if (!b.label.trim() || !b.href || !isSafeLink(b.href)) return "";
      return buttonHtml(b.href, b.label, b.tone, b.align);
    case "trip": {
      const trip = findTrip(b.slug);
      return trip ? tripCard(trip, b.note, o.siteUrl, o.now) : "";
    }
    case "divider":
      return rule(26);
  }
}

function blockText(b: NewsletterBlock, o: Required<Pick<RenderOptions, "siteUrl">> & RenderOptions): string | null {
  const reader = o.reader ?? {};
  switch (b.type) {
    case "heading":
      return mergeTags(b.text, reader).trim() ? `${mergeTags(b.text, reader).trim()}\n` : null;
    case "text":
      return paragraphs(mergeTags(b.text, reader)).map(inlineText).join("\n\n") + "\n";
    case "image":
      return b.caption.trim() ? `[${b.alt || "Image"}] ${b.caption.trim()}\n` : null;
    case "button":
      return b.label.trim() && b.href ? `${b.label.trim()}: ${b.href}\n` : null;
    case "trip": {
      const trip = findTrip(b.slug);
      return trip ? `${trip.name}\n${b.note.trim() || trip.subline}\n${absolute(tripPath(trip), o.siteUrl)}\n` : null;
    }
    case "divider":
      return "———\n";
  }
}

export function eyebrowFor(now: Date): string {
  return `Letters · ${now.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}`;
}

export function renderNewsletter(n: RenderInput, options: RenderOptions): { subject: string; html: string; text: string } {
  const o = { ...options, siteUrl: options.siteUrl ?? EMAIL_SITE_URL, now: options.now ?? new Date() };
  const subject = mergeTags(n.subject, o.reader ?? {}).trim();
  const content = n.blocks.map((b) => blockHtml(b, o)).filter(Boolean).join("\n");
  const html = renderEmail({
    preheader: mergeTags(n.preheader || "", o.reader ?? {}),
    eyebrow: eyebrowFor(o.now),
    title: subject || "One X Destiny",
    content,
    unsubscribeUrl: o.unsubscribeUrl,
  });
  const text = plainText([
    ...n.blocks.map((b) => blockText(b, o)),
    "",
    "One X Destiny · Curated expeditions and private club travel",
    `Unsubscribe: ${o.unsubscribeUrl}`,
  ]);
  return { subject, html, text };
}
