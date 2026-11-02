import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const img0Path = "C:/Users/tejha/.gemini/antigravity-cli/brain/b3532a58-fb95-4882-b491-03d8b621aa63/.user_uploaded/uploaded_media_1793624374779.png";
const img1Path = "C:/Users/tejha/.gemini/antigravity-cli/brain/b3532a58-fb95-4882-b491-03d8b621aa63/.user_uploaded/uploaded_media_1793623956762.png";
const brandDir = path.resolve("public/brand");

if (!fs.existsSync(brandDir)) {
  fs.mkdirSync(brandDir, { recursive: true });
}

async function buildBrandAssets() {
  console.log("1. Processing Logo (img0)...");
  const logoTrimmed = await sharp(img0Path).trim().png().toBuffer();
  
  // Save light / original (cream/gold)
  await sharp(logoTrimmed).png().toFile(path.join(brandDir, "logo-light.png"));
  await sharp(logoTrimmed).png().toFile(path.join(brandDir, "logo.png"));
  
  // Create dark version (#16140F) for light backgrounds
  const logoRaw = await sharp(logoTrimmed).raw().toBuffer({ resolveWithObject: true });
  const logoDarkBuf = Buffer.from(logoRaw.data);
  for (let i = 0; i < logoDarkBuf.length; i += 4) {
    logoDarkBuf[i] = 22;     // R
    logoDarkBuf[i + 1] = 20; // G
    logoDarkBuf[i + 2] = 15; // B
  }
  await sharp(logoDarkBuf, {
    raw: { width: logoRaw.info.width, height: logoRaw.info.height, channels: 4 }
  }).png().toFile(path.join(brandDir, "logo-dark.png"));
  console.log("Logo saved: light, dark, and default in public/brand/");

  console.log("2. Processing Icon & Favicon (img1)...");
  const iconTrimmed = await sharp(img1Path).trim().png().toBuffer();
  await sharp(iconTrimmed).png().toFile(path.join(brandDir, "icon-light.png"));
  await sharp(iconTrimmed).png().toFile(path.join(brandDir, "icon.png"));

  // Dark icon (#16140F)
  const iconRaw = await sharp(iconTrimmed).raw().toBuffer({ resolveWithObject: true });
  const iconDarkBuf = Buffer.from(iconRaw.data);
  for (let i = 0; i < iconDarkBuf.length; i += 4) {
    iconDarkBuf[i] = 22;
    iconDarkBuf[i + 1] = 20;
    iconDarkBuf[i + 2] = 15;
  }
  await sharp(iconDarkBuf, {
    raw: { width: iconRaw.info.width, height: iconRaw.info.height, channels: 4 }
  }).png().toFile(path.join(brandDir, "icon-dark.png"));

  // Build Square PWA / App Icons with centered emblem on dark luxury background
  // 512x512
  const icon512Inner = await sharp(iconTrimmed).resize({ width: 340, height: 340, fit: "inside" }).toBuffer();
  await sharp({
    create: { width: 512, height: 512, channels: 4, background: { r: 11, g: 10, b: 8, alpha: 1 } }
  })
  .composite([{ input: icon512Inner, gravity: "centre" }])
  .png()
  .toFile("public/icon-512.png");

  // 192x192
  const icon192Inner = await sharp(iconTrimmed).resize({ width: 130, height: 130, fit: "inside" }).toBuffer();
  await sharp({
    create: { width: 192, height: 192, channels: 4, background: { r: 11, g: 10, b: 8, alpha: 1 } }
  })
  .composite([{ input: icon192Inner, gravity: "centre" }])
  .png()
  .toFile("public/icon-192.png");

  // apple-touch-icon 180x180
  const icon180Inner = await sharp(iconTrimmed).resize({ width: 120, height: 120, fit: "inside" }).toBuffer();
  await sharp({
    create: { width: 180, height: 180, channels: 4, background: { r: 11, g: 10, b: 8, alpha: 1 } }
  })
  .composite([{ input: icon180Inner, gravity: "centre" }])
  .png()
  .toFile("public/apple-touch-icon.png");

  // Favicon 48x48 PNG and ICO
  const icon48Inner = await sharp(iconTrimmed).resize({ width: 34, height: 34, fit: "inside" }).toBuffer();
  await sharp({
    create: { width: 48, height: 48, channels: 4, background: { r: 11, g: 10, b: 8, alpha: 1 } }
  })
  .composite([{ input: icon48Inner, gravity: "centre" }])
  .png()
  .toFile("public/favicon.png");
  fs.copyFileSync("public/favicon.png", "public/favicon.ico");

  // Favicon SVG with embedded clean high-res PNG for crisp vector rendering in all browsers
  const icon64Inner = await sharp(iconTrimmed).resize({ width: 46, height: 46, fit: "inside" }).png().toBuffer();
  const b64 = icon64Inner.toString("base64");
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="14" fill="#0B0A08"/>
  <rect x="2" y="2" width="60" height="60" rx="12" fill="none" stroke="#C7A86B" stroke-width="1" opacity="0.4"/>
  <image href="data:image/png;base64,${b64}" x="9" y="9" width="46" height="46" />
</svg>`;
  fs.writeFileSync("public/favicon.svg", svgContent, "utf8");

  console.log("All brand and favicon assets created successfully!");
}

buildBrandAssets().catch((err) => {
  console.error("Error building brand assets:", err);
  process.exit(1);
});
