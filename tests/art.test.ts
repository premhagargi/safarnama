import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EMAIL_HEROES, heading, renderEmail, lede } from "@/lib/email-template";
import { EMAIL_HEADLINES } from "@/lib/email-headlines";
import { SPOTS } from "@/components/art/spots";

describe("Email drawings", () => {
  it("has a picture on disk for every hero", () => {
    for (const hero of Object.values(EMAIL_HEROES)) {
      expect(existsSync(join(process.cwd(), "public/email/hero", hero.file)), hero.file).toBe(true);
    }
  });

  it("gives every fixed headline its hero, lifts the headline out, and keeps the words in the alt text", () => {
    for (const hero of Object.values(EMAIL_HEROES)) {
      expect(EMAIL_HEADLINES[hero.headline], hero.headline).toBeTruthy();
      const html = renderEmail({ preheader: "p", eyebrow: "e", title: hero.headline, content: [heading(hero.headline), lede("Body")].join("\n") });
      expect(html).toContain(`/email/hero/${hero.file}`);
      expect(html).not.toContain("oxd-h1:");
      expect(html).toContain(`alt="One X Destiny. ${hero.headline.replace("'", "&#39;")}"`);
      expect(html).toContain("Body");
    }
  });

  it("keeps the white layout with the logo for a headline that has no hero", () => {
    const html = renderEmail({ preheader: "p", eyebrow: "Concierge", title: "Asha has replied", content: heading("Asha has replied") });
    expect(html).toContain("/brand/email-logo.png");
    expect(html).toContain("Asha has replied");
    expect(html).not.toContain("/email/hero/");
  });
});

describe("Site drawings", () => {
  it("each drawing has a shape and ids no other drawing uses", () => {
    const seen = new Set<string>();
    for (const [name, art] of Object.entries(SPOTS)) {
      expect(art.viewBox, name).toMatch(/^\d+ \d+ \d+ \d+$/);
      expect(art.body.length, name).toBeGreaterThan(200);
      for (const m of art.body.matchAll(/id="([^"]+)"/g)) {
        expect(seen.has(m[1]), m[1]).toBe(false);
        seen.add(m[1]);
      }
    }
  });
});
