/**
 * Newsletter content model, shared by the editor, the API and the renderer.
 *
 * A newsletter is an ordered list of blocks. Saving a draft only checks the
 * structure (types, lengths, link schemes), so half-written work always saves.
 * Sending runs `readinessIssues`, which checks that the email is complete.
 */

export const BLOCK_TYPES = ["heading", "text", "image", "button", "trip", "divider"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export type HeadingBlock = { id: string; type: "heading"; text: string; size: "large" | "small" };
/** Light formatting: **bold**, *italic*, [label](https://link). A blank line starts a new paragraph. */
export type TextBlock = { id: string; type: "text"; text: string };
export type ImageBlock = { id: string; type: "image"; src: string; alt: string; href: string; caption: string };
export type ButtonBlock = {
  id: string;
  type: "button";
  label: string;
  href: string;
  tone: "solid" | "outline";
  align: "left" | "center";
};
export type TripBlock = { id: string; type: "trip"; slug: string; note: string };
export type DividerBlock = { id: string; type: "divider" };

export type NewsletterBlock = HeadingBlock | TextBlock | ImageBlock | ButtonBlock | TripBlock | DividerBlock;

export const LIMITS = {
  blocks: 80,
  heading: 160,
  text: 6000,
  label: 48,
  url: 2000,
  alt: 200,
  caption: 240,
  note: 240,
  subject: 150,
  preheader: 200,
  name: 120,
} as const;

/** Personalisation tokens readers can use in the subject, headings and text. */
export const MERGE_TAGS = [{ tag: "{{first_name}}", label: "First name", fallback: "there" }] as const;

export function newBlockId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return `b_${crypto.randomUUID().slice(0, 12)}`;
  return `b_${Math.random().toString(36).slice(2, 14)}`;
}

export function emptyBlock(type: BlockType): NewsletterBlock {
  const id = newBlockId();
  switch (type) {
    case "heading":
      return { id, type, text: "", size: "large" };
    case "text":
      return { id, type, text: "" };
    case "image":
      return { id, type, src: "", alt: "", href: "", caption: "" };
    case "button":
      return { id, type, label: "", href: "", tone: "solid", align: "left" };
    case "trip":
      return { id, type, slug: "", note: "" };
    case "divider":
      return { id, type };
  }
}

/* ── Links ─────────────────────────────────────────────────────────────── */

const SAFE_LINK = /^(https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:\+?[0-9 ()-]+)$/i;
const SAFE_IMAGE = /^(https:\/\/[^\s<>"']+|\/[^\s<>"']*)$/i;

/** Links readers can follow: web, mail and phone. Anything else (javascript:, data:) is refused. */
export function isSafeLink(url: string): boolean {
  return SAFE_LINK.test(url.trim());
}

/** Images must be https or a path on our own site (made absolute when rendered). */
export function isSafeImage(url: string): boolean {
  return SAFE_IMAGE.test(url.trim());
}

/* ── Structural validation (every save) ──────────────────────────────── */

export type BlockProblem = { index: number; field: string; message: string };

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

/**
 * Normalise untrusted input into blocks. Unknown fields are dropped, strings
 * are clipped to their limits, and unsafe link schemes are reported.
 */
export function parseBlocks(input: unknown): { blocks: NewsletterBlock[]; problems: BlockProblem[] } {
  const problems: BlockProblem[] = [];
  if (!Array.isArray(input)) return { blocks: [], problems: [{ index: -1, field: "blocks", message: "Blocks must be a list" }] };
  if (input.length > LIMITS.blocks) {
    problems.push({ index: -1, field: "blocks", message: `A newsletter can hold up to ${LIMITS.blocks} blocks` });
  }
  const seen = new Set<string>();
  const blocks: NewsletterBlock[] = [];

  input.slice(0, LIMITS.blocks).forEach((raw, index) => {
    if (!raw || typeof raw !== "object") {
      problems.push({ index, field: "type", message: "Unknown block" });
      return;
    }
    const r = raw as Record<string, unknown>;
    const type = r.type;
    if (typeof type !== "string" || !(BLOCK_TYPES as readonly string[]).includes(type)) {
      problems.push({ index, field: "type", message: "Unknown block" });
      return;
    }
    let id = typeof r.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(r.id) ? r.id : newBlockId();
    if (seen.has(id)) id = newBlockId();
    seen.add(id);

    const link = (field: string, value: string) => {
      if (value && !isSafeLink(value)) problems.push({ index, field, message: "Use a link that starts with https://, mailto: or tel:" });
    };

    switch (type as BlockType) {
      case "heading":
        blocks.push({ id, type: "heading", text: str(r.text, LIMITS.heading), size: pick(r.size, ["large", "small"], "large") });
        break;
      case "text":
        blocks.push({ id, type: "text", text: str(r.text, LIMITS.text) });
        break;
      case "image": {
        const b: ImageBlock = {
          id,
          type: "image",
          src: str(r.src, LIMITS.url).trim(),
          alt: str(r.alt, LIMITS.alt),
          href: str(r.href, LIMITS.url).trim(),
          caption: str(r.caption, LIMITS.caption),
        };
        if (b.src && !isSafeImage(b.src)) problems.push({ index, field: "src", message: "Use an image link that starts with https://" });
        link("href", b.href);
        blocks.push(b);
        break;
      }
      case "button": {
        const b: ButtonBlock = {
          id,
          type: "button",
          label: str(r.label, LIMITS.label),
          href: str(r.href, LIMITS.url).trim(),
          tone: pick(r.tone, ["solid", "outline"], "solid"),
          align: pick(r.align, ["left", "center"], "left"),
        };
        link("href", b.href);
        blocks.push(b);
        break;
      }
      case "trip":
        blocks.push({ id, type: "trip", slug: str(r.slug, 120), note: str(r.note, LIMITS.note) });
        break;
      case "divider":
        blocks.push({ id, type: "divider" });
        break;
    }
  });

  return { blocks, problems };
}

/* ── Readiness (before a test or a send) ─────────────────────────────── */

export type ReadinessIssue = { blockId?: string; field: string; message: string };

export function readinessIssues(
  n: { subject: string; blocks: NewsletterBlock[] },
  tripExists: (slug: string) => boolean
): ReadinessIssue[] {
  const issues: ReadinessIssue[] = [];
  if (!n.subject.trim()) issues.push({ field: "subject", message: "Add a subject line" });
  const hasContent = n.blocks.some((b) => b.type !== "divider");
  if (!hasContent) issues.push({ field: "blocks", message: "Add something to say" });

  for (const b of n.blocks) {
    switch (b.type) {
      case "heading":
      case "text":
        if (!b.text.trim()) issues.push({ blockId: b.id, field: "text", message: `This ${b.type} is empty` });
        break;
      case "image":
        if (!b.src) issues.push({ blockId: b.id, field: "src", message: "Choose an image" });
        else if (!b.alt.trim()) issues.push({ blockId: b.id, field: "alt", message: "Describe the image for people who can't see it" });
        break;
      case "button":
        if (!b.label.trim()) issues.push({ blockId: b.id, field: "label", message: "Name the button" });
        if (!b.href) issues.push({ blockId: b.id, field: "href", message: "Add the button's link" });
        break;
      case "trip":
        if (!b.slug) issues.push({ blockId: b.id, field: "slug", message: "Pick a trip" });
        else if (!tripExists(b.slug)) issues.push({ blockId: b.id, field: "slug", message: "This trip is no longer on the site" });
        break;
    }
  }
  return issues;
}

/** Fill {{first_name}} (and {{first_name|fallback}}) for one reader. */
export function mergeTags(text: string, reader: { firstName?: string | null }): string {
  return text.replace(/\{\{\s*first_name\s*(?:\|\s*([^}]*?)\s*)?\}\}/gi, (_m, fallback?: string) => {
    const name = reader.firstName?.trim();
    return name || fallback || "there";
  });
}

export function firstNameOf(name: string | null | undefined): string | null {
  const first = name?.trim().split(/\s+/)[0];
  return first ? first.slice(0, 40) : null;
}
