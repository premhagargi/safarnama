import { describe, expect, it } from "vitest";
import { between, pose, shouldClose } from "~/morph/math";
import { hold, keepUnder, reach, restingPlace } from "~/features/gallery/zoom";

const card = { x: 20, y: 300, width: 96, height: 104 };
const page = { x: 0, y: 0, width: 390, height: 424 };

describe("a part moving between screens", () => {
  it("starts exactly over the card and ends exactly in its place", () => {
    const k = card.width / page.width;
    const start = pose(0, card, page, k);
    expect(start.scale).toBeCloseTo(k);
    expect(start.translateX).toBeCloseTo(card.x);
    // Middles line up, so a part that is taller by a hair doesn't jump.
    expect(start.translateY + (page.height * k) / 2).toBeCloseTo(card.y + card.height / 2);
    expect(pose(1, card, page, k)).toEqual({ translateX: 0, translateY: 0, scale: 1 });
  });

  it("goes home to the card even after the page has scrolled", () => {
    const k = card.width / page.width;
    const p = pose(0, card, page, k, 500);
    expect(p.translateY - 500 + (page.height * k) / 2).toBeCloseTo(card.y + card.height / 2);
  });

  it("holds at both ends of a stretch", () => {
    expect(between(0.1, 0.2, 0.6)).toBe(0);
    expect(between(0.4, 0.2, 0.6)).toBeCloseTo(0.5);
    expect(between(0.9, 0.2, 0.6)).toBe(1);
  });

  it("closes on a long drag or a quick flick, and never on a nudge", () => {
    expect(shouldClose(300, 0, 390)).toBe(true);
    expect(shouldClose(40, 900, 390)).toBe(true);
    expect(shouldClose(10, 2000, 390)).toBe(false);
    expect(shouldClose(60, 100, 390)).toBe(false);
  });
});

describe("zooming a photo", () => {
  it("keeps the point under the fingers where it is", () => {
    const point = 80;
    const offset = keepUnder(0, point, 1, 2.4);
    // The spot that was at `point` is drawn at offset + spot * scale.
    expect(offset + point * 2.4).toBeCloseTo(point);
  });

  it("never lets an edge come inside the screen", () => {
    expect(reach(390, 390, 1)).toBe(0);
    expect(reach(390, 390, 2)).toBe(195);
    expect(reach(260, 844, 2)).toBe(0);
    expect(hold(500, 195)).toBe(195);
    expect(hold(-500, 195)).toBe(-195);
  });

  it("leaves the trip page from the same cut and framing it had there", () => {
    const [W, H, hero, w, h] = [390, 844, 424, 390, 260];
    const centred = restingPlace(w, h, W, H, hero, { x: 50, y: 50, rise: 0 });
    expect(h * centred.scale).toBeCloseTo(hero);
    expect(centred.x).toBeCloseTo(0);
    expect(centred.y).toBeCloseTo(hero / 2 - H / 2);
    // Raised photos stay anchored to the bottom of the frame.
    const raised = restingPlace(w, h, W, H, hero, { x: 50, y: 50, rise: 40 });
    expect(H / 2 + raised.y + (h * raised.scale) / 2).toBeCloseTo(hero);
  });
});
