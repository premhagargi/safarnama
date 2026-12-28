import { describe, expect, it, vi } from "vitest";
import { added, isUsual, MOST, moved, removed, tidy, USUAL } from "~/features/bar/choice";

vi.mock("~/lib/store", () => ({ createStore: (first: unknown) => ({ get: () => first, set: () => {}, useValue: () => first }) }));

describe("the guest's own bottom bar", () => {
  it("keeps only places that exist, once each, and no more than fit", () => {
    expect(tidy(["trips", "trips", "nowhere", 4, "saved", "at-club", "at-shop"])).toEqual(["trips", "saved", "at-club"]);
    expect(tidy("saved")).toBeNull();
    expect(tidy([])).toEqual([]);
  });
  it("adds until it is full, and never twice", () => {
    expect(added(["saved"], "trips")).toEqual(["saved", "trips"]);
    expect(added(["saved"], "saved")).toEqual(["saved"]);
    const full = ["saved", "trips", "at-club"];
    expect(full).toHaveLength(MOST);
    expect(added(full, "at-shop")).toBe(full);
  });
  it("moves one step and stops at the ends", () => {
    expect(moved(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(moved(["a", "b"], "a", -1)).toEqual(["a", "b"]);
    expect(moved(["a", "b"], "b", 1)).toEqual(["a", "b"]);
  });
  it("knows when it is back to how it came", () => {
    expect(isUsual([...USUAL])).toBe(true);
    expect(isUsual(["trips", "saved"])).toBe(false);
    expect(removed(["saved", "trips"], "saved")).toEqual(["trips"]);
  });
});
