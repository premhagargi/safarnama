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

const assets = ["travel-kit.webp", "travel-v2.png", "fomr-form-qr-code.png", "adobe-express-qr-code.png", "ticket-card-bg.png"];
for (const asset of assets) {
  const assetSrc = path.join(rootDir, "public", asset);
  const assetDest = path.join(rootDir, "out", asset);
  if (fs.existsSync(assetSrc) && fs.existsSync(path.dirname(assetDest))) {
    fs.copyFileSync(assetSrc, assetDest);
    console.log(`Successfully ensured out/${asset} is present.`);
  }
}

const explorerSrc = path.join(rootDir, "public", "explorer-profile", "index.html");
const explorerDest = path.join(rootDir, "out", "explorer-profile", "index.html");
if (fs.existsSync(explorerSrc) && fs.existsSync(path.dirname(path.dirname(explorerDest)))) {
  const destDir = path.dirname(explorerDest);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(explorerSrc, explorerDest);
  console.log("Successfully copied public/explorer-profile/index.html to out/explorer-profile/index.html.");
}
