/**
 * One X Destiny — Launch Campaign Configuration
 *
 * This file governs the exclusive launch campaign phase on the main branch.
 * When the actual square QR code image and Google Form link are provided,
 * update `qrImageSrc` and `googleFormUrl` below.
 */

export const CAMPAIGN_CONFIG = {
  /**
   * The actual square QR code image asset path.
   * Place the square image into `/public/` (e.g. `/public/qr-priority.png`)
   * and set `qrImageSrc: "/qr-priority.png"`.
   * Leave empty ("") to show the polished architectural development placeholder.
   */
  qrImageSrc: "",

  /**
   * Google Form destination URL for priority list registration.
   * When available, set this to the full Google Form URL (e.g. "https://forms.gle/...").
   * Leave empty ("") while the form is in development.
   */
  googleFormUrl: "",

  /**
   * Core mandatory messaging (required by campaign direction):
   */
  headline: "An exclusive experience is on the way.",
  supportingStatement: "Sign up now for early-bird access to our exclusive experience.",
  priorityListMessage: "Stay updated and join our priority list to claim exclusive early-bird access.",

  /**
   * Approved campaign descriptors:
   */
  statusBadge: "EXCLUSIVE ACCESS · COMING SOON",
  eyebrowPhrase: "YOUR INVITATION STARTS HERE",
  secondaryPhrase: "BE AMONG THE FIRST",
  mantra: "A NEW EXPERIENCE. A SELECT FEW. FIRST ACCESS.",
  cohortTag: "INAUGURAL COHORT · 2026",
  originCity: "Bengaluru, Karnataka",
  homeCoordinates: "12.9716° N 77.5946° E",
};
