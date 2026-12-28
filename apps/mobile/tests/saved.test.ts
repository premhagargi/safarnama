import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "~/lib/api";
import { noteStore, savedStore, withNote } from "~/lib/saved";
import { flushSaved, forgetSaved, joinSaved, restoreSaved, setNote, setSaved } from "~/lib/savedSync";

const site = vi.hoisted(() => ({ saved: new Set<string>(), offline: false, guest: true, calls: [] as string[] }));
vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove() {} }) }, Platform: { OS: "ios" } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async () => null, setItem: async () => {} } }));
vi.mock("~/lib/session", () => ({ currentGuest: () => (site.guest ? { id: "g" } : null) }));
vi.mock("~/lib/api", async (real) => {
  const actual = await real<typeof import("~/lib/api")>();
  return {
    ...actual,
    api: vi.fn(async (path: string, o?: { method?: string; body?: { tripSlug?: string; items?: { tripSlug: string }[] } }) => {
      if (site.offline) throw new actual.ApiError("offline", 0, "OFFLINE");
      if (o?.body?.items) o.body.items.forEach((i) => site.saved.add(i.tripSlug));
      else if (o?.method === "PATCH") site.calls.push(`~${path.split("/").pop()}:${(o.body as { note?: string | null }).note ?? ""}`);
      else if (o?.method === "DELETE") {
        site.calls.push(`-${path.split("/").pop()}`);
        if (!site.saved.delete(path.split("/").pop() ?? "")) throw new actual.ApiError("gone", 404);
      } else if (o?.body?.tripSlug) {
        site.calls.push(`+${o.body.tripSlug}`);
        site.saved.add(o.body.tripSlug);
      }
      return { favourites: [...site.saved].map((tripSlug) => ({ tripSlug })) };
    }),
  };
});

describe("saved trips, on the phone and the account", () => {
  beforeEach(() => {
    forgetSaved();
    Object.assign(site, { saved: new Set(), offline: false, guest: true, calls: [] });
  });

  it("answers at once and tells the site after", async () => {
    setSaved("spiti", true);
    expect(savedStore.get()).toEqual(["spiti"]);
    await flushSaved();
    expect([...site.saved]).toEqual(["spiti"]);
  });
  it("waits out no signal, and sends only the last word on each trip", async () => {
    site.offline = true;
    setSaved("spiti", true);
    await flushSaved();
    setSaved("spiti", false);
    setSaved("goa", true);
    await flushSaved();
    expect(site.saved.size).toBe(0);
    site.offline = false;
    await flushSaved();
    expect([...site.saved]).toEqual(["goa"]);
    expect(site.calls).not.toContain("+spiti");
  });
  it("undo keeps the old order", async () => {
    setSaved("a", true);
    setSaved("b", true);
    const before = savedStore.get();
    setSaved("a", false);
    restoreSaved(before, "a");
    await flushSaved();
    expect(savedStore.get()).toEqual(["b", "a"]);
    expect([...site.saved].sort()).toEqual(["a", "b"]);
  });
  it("signing in joins both lists, and signed out nothing is sent", async () => {
    site.guest = false;
    setSaved("here", true);
    expect(site.calls).toEqual([]);
    site.guest = true;
    site.saved.add("there");
    await joinSaved();
    expect(savedStore.get()).toEqual(["here", "there"]);
    expect([...site.saved].sort()).toEqual(["here", "there"]);
  });
  it("a trip that is already gone doesn't block the rest", async () => {
    setSaved("ghost", false);
    setSaved("b", true);
    await flushSaved();
    expect([...site.saved]).toEqual(["b"]);
    expect(ApiError).toBeDefined();
  });

  it("sends a note after the trip it belongs to, and keeps the last words", async () => {
    setSaved("kutch", true);
    setNote("kutch", "  Ask Rohan ");
    await flushSaved();
    expect(noteStore.get()).toEqual({ kutch: "Ask Rohan" });
    expect(site.calls.at(-1)).toBe("~kutch:Ask Rohan");
    setNote("kutch", "");
    await flushSaved();
    expect(noteStore.get()).toEqual({});
    expect(site.calls.at(-1)).toBe("~kutch:");
    expect(withNote({}, "a", "x".repeat(300)).a).toHaveLength(200);
  });
});
