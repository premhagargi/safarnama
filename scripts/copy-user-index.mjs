import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const srcPath = path.join(rootDir, "public", "index.html");
const destPath = path.join(rootDir, "out", "index.html");

if (fs.existsSync(srcPath) && fs.existsSync(path.dirname(destPath))) {
  fs.copyFileSync(srcPath, destPath);
  console.log("Successfully copied public/index.html to out/index.html (byte-for-byte identical to user HTML).");
} else {
  console.warn("Could not copy index.html: source or destination directory missing.");
}

const assets = ["travel-kit.webp", "fomr-form-qr-code.png"];
for (const asset of assets) {
  const assetSrc = path.join(rootDir, "public", asset);
  const assetDest = path.join(rootDir, "out", asset);
  if (fs.existsSync(assetSrc) && fs.existsSync(path.dirname(assetDest))) {
    fs.copyFileSync(assetSrc, assetDest);
    console.log(`Successfully ensured out/${asset} is present.`);
  }
}
