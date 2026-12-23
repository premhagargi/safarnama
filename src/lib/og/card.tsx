/**
 * Link preview cards (1200×630) for WhatsApp, Instagram, X, LinkedIn and search.
 *
 * Every public page gets one through Next's `opengraph-image` file convention, so a shared link
 * always shows the place, the trip's name and its length in the site's own type and colours.
 * Prices stay off: they change, and a forwarded preview keeps the old one for weeks.
 *
 * The card is drawn with `next/og`, then saved as a JPEG with sharp when it is installed, because
 * WhatsApp and some other apps skip a preview image that is too heavy, and a photo saved as PNG
 * weighs close to a megabyte. Photos load from /public or, for trips abroad, from the photo's own
 * address. If a photo can't be loaded, the card falls back to the place's colour so the build never fails.
 */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/jpeg";

const INK = "#27262D";
const INK_MUTED = "#65626E";
const CREAM = "#FFF6EA";
const CRIMSON = "#C42746";

export interface CardInput {
  /** Short line above the title, e.g. "Small-group tour · 9 days". */
  kicker: string;
  title: string;
  /** One sentence under the title. */
  line?: string;
  /** "/media/spiti/hero.jpg" or a full https address. */
  photo?: string | null;
  /** Shown where the photo would be when it can't load. */
  tone?: string;
}

const fromRoot = (...p: string[]) => join(process.cwd(), ...p);

let fontsCache: Promise<{ medium: Buffer; bold: Buffer }> | null = null;
function fonts() {
  fontsCache ??= Promise.all([
    readFile(fromRoot("src/assets/fonts/DMSans-Medium.ttf")),
    readFile(fromRoot("src/assets/fonts/DMSans-Bold.ttf")),
  ]).then(([medium, bold]) => ({ medium, bold }));
  return fontsCache;
}

let logoCache: Promise<string> | null = null;
function logo() {
  logoCache ??= readFile(fromRoot("public/brand/logo-dark.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);
  return logoCache;
}

type Sharp = (typeof import("sharp"))["default"];
let sharpCache: Promise<Sharp | null> | null = null;
/** sharp comes with Next.js. If a host ever lacks it, cards are sent as PNG instead. */
function loadSharp() {
  sharpCache ??= import("sharp").then((m) => m.default).catch(() => null);
  return sharpCache;
}

async function photoBytes(src: string): Promise<Buffer | null> {
  try {
    if (src.startsWith("/")) return await readFile(fromRoot("public", src.replace(/^\/+/, "")));
    if (!src.startsWith("https://")) return null;
    const url = new URL(src);
    if (url.hostname === "images.unsplash.com") {
      url.searchParams.set("w", "1000");
      url.searchParams.set("fm", "jpg");
      url.searchParams.delete("auto");
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/** The photo as a JPEG data address, cut to the card's right half. Null when it can't be read. */
async function photoData(src: string | null | undefined): Promise<string | null> {
  if (!src) return null;
  const bytes = await photoBytes(src);
  if (!bytes) return null;
  const sharp = await loadSharp();
  if (sharp) {
    try {
      const jpg = await sharp(bytes).resize(PHOTO_W, OG_SIZE.height, { fit: "cover", position: "attention" }).jpeg({ quality: 82 }).toBuffer();
      return `data:image/jpeg;base64,${jpg.toString("base64")}`;
    } catch {
      return null;
    }
  }
  // Without sharp, only formats the renderer reads directly.
  return /\.jpe?g$/i.test(src) || src.includes("fm=jpg") ? `data:image/jpeg;base64,${bytes.toString("base64")}` : null;
}

const PHOTO_W = 560;

function titleSize(title: string): number {
  if (title.length <= 22) return 68;
  if (title.length <= 36) return 58;
  return 48;
}

export async function renderCard(input: CardInput): Promise<Response> {
  const [{ medium, bold }, logoSrc, photo] = await Promise.all([fonts(), logo(), photoData(input.photo)]);

  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: CREAM, fontFamily: "DM Sans" }}>
        <div
          style={{
            width: OG_SIZE.width - PHOTO_W,
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 56px 60px 64px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} width={176} height={66} alt="" style={{ objectFit: "contain", objectPosition: "left" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 500, color: CRIMSON, marginBottom: 18 }}>{input.kicker}</div>
            <div
              style={{
                display: "flex",
                fontSize: titleSize(input.title),
                fontWeight: 700,
                lineHeight: 1.06,
                letterSpacing: -1.2,
                color: INK,
              }}
            >
              {input.title}
            </div>
            {input.line ? (
              <div style={{ display: "flex", fontSize: 26, fontWeight: 500, lineHeight: 1.35, color: INK_MUTED, marginTop: 22 }}>
                {input.line}
              </div>
            ) : null}
          </div>
        </div>
        <div style={{ width: PHOTO_W, height: "100%", display: "flex", background: input.tone ?? INK }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} width={PHOTO_W} height={OG_SIZE.height} alt="" style={{ objectFit: "cover" }} />
          ) : null}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "DM Sans", data: medium, weight: 500, style: "normal" },
        { name: "DM Sans", data: bold, weight: 700, style: "normal" },
      ],
    }
  );

  const sharp = await loadSharp();
  if (!sharp) return png;
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}

/** Clip a sentence for the card without cutting a word in half. */
export function clip(text: string, max = 110): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "")}…`;
}
