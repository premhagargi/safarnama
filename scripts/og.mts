/**
 * Generates social share images (1200×630) and app icons into /public.
 *
 *   npm run og
 *
 * Uses the same photography as the site (src/data/media.ts) and the self-hosted
 * fonts, rendered by headless Chromium (Playwright). Re-run whenever trips,
 * destinations or stories change. Prices are deliberately left off share
 * images — they go stale and, while provisional, must not circulate.
 *
 * Requires Node 22.18+ (TypeScript type-stripping) and a Chromium for
 * Playwright: `npx playwright install chromium` on a fresh machine.
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mediaFor } from "../src/data/media.ts";
import { DESTINATIONS } from "../src/data/destinations.ts";
import { TRIPS } from "../src/data/trips.ts";
import { STORIES } from "../src/data/stories.ts";
import { ORIGINS } from "../src/data/origins.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "public/og");
mkdirSync(out, { recursive: true });

const font = (pkg: string, file: string) =>
  `data:font/woff2;base64,${readFileSync(resolve(root, "node_modules", pkg, "files", file)).toString("base64")}`;

const FONTS = `
@font-face{font-family:Cormorant;src:url(${font("@fontsource-variable/cormorant-garamond", "cormorant-garamond-latin-wght-normal.woff2")}) format("woff2");font-weight:300 700}
@font-face{font-family:Cormorant;font-style:italic;src:url(${font("@fontsource-variable/cormorant-garamond", "cormorant-garamond-latin-wght-italic.woff2")}) format("woff2");font-weight:300 700}
@font-face{font-family:Manrope;src:url(${font("@fontsource-variable/manrope", "manrope-latin-wght-normal.woff2")}) format("woff2");font-weight:200 800}
@font-face{font-family:GeistMono;src:url(${font("@fontsource-variable/geist-mono", "geist-mono-latin-wght-normal.woff2")}) format("woff2");font-weight:100 900}
`;

/** A destination's hero photograph, inlined so the page needs no network. */
function photo(slug: string): string {
  const m = mediaFor(slug);
  const rel = (m.hero ?? m.heroPortrait ?? "").replace(/^\//, "");
  const file = resolve(root, "public", rel.replace(/\.(jpe?g|png)$/i, "-1280.webp"));
  const fallback = resolve(root, "public", rel);
  let path = file;
  try { readFileSync(file); } catch { path = fallback; }
  const mime = path.endsWith(".webp") ? "image/webp" : "image/jpeg";
  return `data:${mime};base64,${readFileSync(path).toString("base64")}`;
}

type Card = { file: string; kicker: string; title: string; italic?: string; sub: string; meta: string; dest: (typeof DESTINATIONS)[number] };

function page(c: Card) {
  const art = `<img src="${photo(c.dest.slug)}" alt="">`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#0B0A08;color:#E8E0D2;font-family:Manrope;overflow:hidden;position:relative}
.art{position:absolute;right:0;top:0;width:640px;height:630px}
.art img{width:100%;height:100%;object-fit:cover;display:block}
.art:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0B0A08 0%,rgba(11,10,8,.55) 22%,rgba(11,10,8,.1) 55%,transparent 100%),linear-gradient(0deg,rgba(11,10,8,.55),transparent 40%)}
.frame{position:absolute;inset:14px;border:1px solid rgba(199,168,107,.45)}
.txt{position:absolute;left:72px;top:64px;bottom:64px;width:640px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:14px}
.brand b{font-family:Cormorant;font-weight:600;font-size:34px;letter-spacing:.06em}
.brand i{display:block;width:26px;height:1px;background:#C7A86B}
.brand span{font-family:GeistMono;font-size:13px;letter-spacing:.3em;color:#A39C8F}
.kicker{margin-top:auto;display:flex;align-items:center;gap:14px;color:#C7A86B;font-family:GeistMono;font-size:16px;letter-spacing:.1em;text-transform:uppercase}
.kicker:before{content:"";width:32px;height:1px;background:#C7A86B}
h1{margin-top:22px;font-family:Cormorant;font-weight:500;font-size:${c.title.length > 26 ? 64 : 76}px;line-height:.98;letter-spacing:-.015em}
h1 em{font-style:italic;font-weight:400;color:#C7A86B}
p{margin-top:20px;font-size:24px;line-height:1.35;color:#A39C8F;max-width:560px}
.meta{margin-top:28px;font-family:GeistMono;font-size:15px;letter-spacing:.12em;text-transform:uppercase;color:#E8E0D2;opacity:.8}
</style></head><body>
<div class="art">${art}</div><div class="frame"></div>
<div class="txt">
<div class="brand"><b>ONE-X</b><i></i><span>DESTINY</span></div>
<div class="kicker">${c.kicker}</div>
<h1>${c.title}${c.italic ? ` <em>${c.italic}</em>` : ""}</h1>
<p>${c.sub}</p>
<div class="meta">${c.meta}</div>
</div></body></html>`;
}

const d = (slug: string) => DESTINATIONS.find((x) => x.slug === slug)!;
const two = (n: number) => String(n).padStart(2, "0");

const cards: Card[] = [
  { file: "default", kicker: "Curated journeys across India", title: "Places worth", italic: "keeping.", sub: "Fixed dates, small groups, a Host on the ground, and a numbered card from every trip.", meta: "onexdestiny.com", dest: d("spiti") },
  ...TRIPS.map((t) => {
    const dest = d(t.destination);
    return {
      file: `trip-${t.slug}`,
      kicker: `${t.type === "tour" ? "Tour" : "Vacation"} · Destination ${dest.number}`,
      title: t.name,
      sub: t.subline,
      meta: `${two(t.days)} days · ${two(t.nights)} nights · ${dest.coordinates}`,
      dest,
    };
  }),
  ...DESTINATIONS.map((x) => ({ file: `dest-${x.slug}`, kicker: `Destination ${x.number}`, title: x.city, sub: x.headline, meta: x.coordinates, dest: x })),
  ...STORIES.map((s) => ({ file: `story-${s.slug}`, kicker: `Stories · ${d(s.destination).city}`, title: s.title, sub: s.dek, meta: `${s.readMinutes} min read`, dest: d(s.destination) })),
  ...ORIGINS.map((o) => ({ file: `from-${o.slug}`, kicker: `Leaving from ${o.name}`, title: `Trips from ${o.name}`, sub: "Guided Tours and stay-led Vacations, with transit from your city.", meta: "onexdestiny.com", dest: d(({ delhi: "spiti", mumbai: "kutch", bengaluru: "jaisalmer", hyderabad: "udaipur", kolkata: "varanasi" } as Record<string, string>)[o.slug] ?? "spiti") })),
];

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const pg = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const c of cards) {
  await pg.setContent(page(c), { waitUntil: "load" });
  await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: resolve(out, `${c.file}.png`) });
}

// App icons from the favicon
const favicon = readFileSync(resolve(root, "public/favicon.svg"), "utf8");
for (const [name, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]] as const) {
  await pg.setViewportSize({ width: size, height: size });
  await pg.setContent(`<html><body style="margin:0">${favicon.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  await pg.screenshot({ path: resolve(root, "public", name), omitBackground: false });
}
await browser.close();
console.log(`Wrote ${cards.length} share images and 3 icons.`);
