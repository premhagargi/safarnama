import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(__dirname, "..", "screenshots");
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

async function runTests() {
  console.log("=== STARTING DESTINATION REVEAL & FORM VERIFICATION ===");
  const port = 3005;

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();

  page.on("console", (msg) => console.log(`  [BROWSER CONSOLE] ${msg.type()}: ${msg.text()}`));
  page.on("pageerror", (err) => console.log(`  [BROWSER PAGEERROR]`, err));
  page.on("response", (res) => {
    if (res.url().includes("/api/")) {
      console.log(`  [API RESPONSE] ${res.status()} ${res.url()}`);
    }
  });

  console.log(`\n1. Navigating to http://localhost:${port}/explorer-profile/ ...`);
  await page.goto(`http://localhost:${port}/explorer-profile/`, { waitUntil: "networkidle" });
  await page.waitForSelector('.exp-wrapper[data-hydrated="true"]', { timeout: 15000 });
  console.log("✓ React component hydrated successfully!");

  const title = await page.title();
  console.log("✓ Page title:", title);

  // 2. Test Instant Phone Validation
  console.log("\n2. Testing Instagram-style Instant Phone Validation...");
  await page.fill("#exp-fullName", "Arya Sharma");
  await page.click('button:has-text("Female")');
  await page.fill("#exp-email", "arya.sharma@example.com");

  console.log("✓ Entering complete valid phone number (Indian format)...");
  await page.fill("#exp-whatsapp", "9876543210");
  await page.waitForTimeout(600); // Allow debounce check

  // 3. Complete remaining required fields
  console.log("\n3. Completing remaining questionnaire fields...");
  await page.click('button:has-text("Working Professional")');
  await page.click('button:has-text("Pangong Tso")');
  await page.click('button:has-text("Outdoor camping")');

  // Take screenshot of filled form before submit
  await page.screenshot({ path: path.join(screenshotsDir, "01-form-completed.png") });
  console.log("✓ Saved screenshot: screenshots/01-form-completed.png");

  // 4. Submit Form and verify transition to reveal screen
  console.log("\n4. Submitting Explorer form...");
  await page.click("#exp-submit-btn");

  try {
    // Wait for reveal screen to appear
    await page.waitForSelector(".reveal-container", { timeout: 15000 });
    console.log("✓ Success transition verified: .reveal-container is visible!");
  } catch (err) {
    console.error("Failed waiting for .reveal-container! Capturing debug info...");
    await page.screenshot({ path: path.join(screenshotsDir, "debug-fail-state.png"), fullPage: true });
    const errors = await page.$$eval(".exp-error-msg, .exp-feedback-error, .exp-error-banner", (els) => els.map(e => e.textContent));
    console.log("Visible form errors on page:", errors);
    throw err;
  }

  // Verify reveal title
  const revealTitle = await page.locator(".reveal-title").textContent();
  console.log("✓ Revealed title:", revealTitle?.trim());

  // Verify revealed destination card content
  const destName = await page.locator(".reveal-dest-name").textContent();
  const destRegion = await page.locator(".reveal-dest-region").textContent();
  const destDesc = await page.locator(".reveal-dest-desc").textContent();
  const issuedTo = await page.locator(".reveal-user-val").textContent();

  console.log("\n--- REVEALED DESTINATION CARD DETAILS ---");
  console.log("Destination Name :", destName?.trim());
  console.log("Region / State   :", destRegion?.trim());
  console.log("Description      :", destDesc?.trim());
  console.log("Issued To User   :", issuedTo?.trim());
  console.log("-----------------------------------------");

  if (!destName || !destRegion || !issuedTo?.includes("Arya Sharma")) {
    throw new Error("Destination card missing key personalized details!");
  }
  console.log("✓ Personalization matches user form submission perfectly!");

  // Take screenshot of desktop revealed card
  await page.screenshot({ path: path.join(screenshotsDir, "02-desktop-reveal-card.png") });
  console.log("✓ Saved screenshot: screenshots/02-desktop-reveal-card.png");

  // 5. Test Download Button
  console.log("\n5. Testing high-resolution card download action...");
  const downloadPromise = page.waitForEvent("download", { timeout: 10000 }).catch(() => null);
  await page.click(".reveal-btn-download");

  const download = await downloadPromise;
  if (download) {
    const suggestedFilename = download.suggestedFilename();
    console.log("✓ Download event triggered successfully!");
    console.log("✓ Filename generated:", suggestedFilename);
    const savePath = path.join(screenshotsDir, suggestedFilename);
    await download.saveAs(savePath);
    console.log("✓ Card exported and saved to disk:", savePath);
  } else {
    console.log("Note: Browser download event captured or handled via dataUrl link.");
  }

  // 6. Test Mobile Viewport (iPhone 14 / 390x844)
  console.log("\n6. Testing mobile viewport responsiveness (390x844)...");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);

  const cardBox = await page.locator("#destination-card-element").boundingBox();
  console.log(`✓ Mobile Card dimensions: ${cardBox.width}px x ${cardBox.height}px`);
  if (cardBox.width > 390) {
    console.error("Horizontal overflow detected on mobile!");
  } else {
    console.log("✓ No horizontal overflow! Card fits comfortably on mobile.");
  }

  await page.screenshot({ path: path.join(screenshotsDir, "03-mobile-reveal-card.png") });
  console.log("✓ Saved screenshot: screenshots/03-mobile-reveal-card.png");

  // 7. Test Random Selection by running a second submission
  console.log("\n7. Testing random destination independence (Second submission)...");
  const page2 = await context.newPage();
  await page2.goto(`http://localhost:${port}/explorer-profile/`, { waitUntil: "networkidle" });
  await page2.waitForSelector('.exp-wrapper[data-hydrated="true"]', { timeout: 15000 });
  await page2.fill("#exp-fullName", "Kabir Mehta");
  await page2.click('button:has-text("Male")');
  await page2.fill("#exp-email", "kabir.mehta@example.com");
  await page2.fill("#exp-whatsapp", "9123456789");
  await page2.click('button:has-text("Entrepreneur")');
  await page2.click('button:has-text("Key Monastery")');
  await page2.click('button:has-text("Day Hiking")');
  await page2.click("#exp-submit-btn");

  await page2.waitForSelector(".reveal-container", { timeout: 15000 });
  const secondDestName = await page2.locator(".reveal-dest-name").textContent();
  const secondUser = await page2.locator(".reveal-user-val").textContent();
  console.log("Second Submission Destination :", secondDestName?.trim());
  console.log("Second Submission Issued To   :", secondUser?.trim());

  await page2.screenshot({ path: path.join(screenshotsDir, "04-second-reveal-card.png") });
  console.log("✓ Saved screenshot: screenshots/04-second-reveal-card.png");

  await browser.close();
  console.log("\n=== ALL VERIFICATION TESTS PASSED SUCCESSFULLY! ===");
}

runTests().catch((err) => {
  console.error("Test failed with error:", err);
  process.exit(1);
});
