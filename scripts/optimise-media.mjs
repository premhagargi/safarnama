/**
 * Re-encodes every source photo in public/media into responsive WebP
 * (and AVIF) variants: <name>-640.webp, -1280.webp, -2000.webp.
 * The original .jpg is kept as the universal fallback.
 *
 *   node scripts/optimise-media.mjs
 */
import sharp from "sharp";
import { readdirSync, statSync, existsSync, writeFileSync } from "node:fs";
import { join, parse } from "node:path";

const ROOT = "public/media";
const WIDTHS = [640, 1280, 2000];
let made = 0;
/** public path of source -> widths that exist, read by src/data/media.ts */
const manifest = {};

for (const dir of readdirSync(ROOT)) {
  const full = join(ROOT, dir);
  if (!statSync(full).isDirectory()) continue;
  for (const file of readdirSync(full)) {
    if (!/\.(jpe?g|png)$/i.test(file) || /-\d+\.(webp|avif)$/.test(file)) continue;
    const { name } = parse(file);
    const src = join(full, file);
    const meta = await sharp(src).metadata();
    manifest["/" + src.replace(/^public\//, "")] = WIDTHS.filter((w) => !meta.width || w <= meta.width);
    for (const w of WIDTHS) {
      if (meta.width && w > meta.width) continue;
      const base = sharp(src).resize({ width: w, withoutEnlargement: true });
      const webp = join(full, `${name}-${w}.webp`);
      const avif = join(full, `${name}-${w}.avif`);
      if (!existsSync(webp)) { await base.clone().webp({ quality: 74, effort: 5 }).toFile(webp); made++; }
      if (!existsSync(avif)) { await base.clone().avif({ quality: 52, effort: 4 }).toFile(avif); made++; }
    }
    console.log("optimised", join(dir, file));
  }
}
writeFileSync("src/data/media-manifest.json", JSON.stringify(manifest, null, 2));
console.log(`${made} variants written; manifest updated`);
