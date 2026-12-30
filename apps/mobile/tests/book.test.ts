import { beforeEach, describe, expect, it, vi } from "vitest";
import { bookingTotal } from "@/lib/booking-total";
import { change, draftStore, forgetDraft, keyFor, nobody, setCount, startDraft } from "~/features/book/draft";
import { firstProblem, isPhone, manifest, samePhone, total } from "~/features/book/rules";

vi.mock("expo-crypto", () => ({ randomUUID: () => `id-${Math.random()}` }));

const ready = { count: 2, you: { name: "Asha Rao", age: "31", gender: "female" }, phone: "98765 43210", others: [{ ...nobody, name: "Ravi  Rao", age: "33" }], emergency: { name: "Meena", phone: "+91 91234 56789", relation: "" }, terms: true };

describe("checkout", () => {
  beforeEach(() => forgetDraft());

  it("adds up the same as the site, for every size and room", () => {
    for (const count of [1, 2, 7, 20])
      for (const room of ["twin", "single"] as const)
        expect(total({ price: 18499, count, room, extra: 4200 }).total).toBe(bookingTotal({ pricePerPerson: 18499, travellers: count, room, singleSupplement: 4200 }).total);
  });

  it("asks for things from the top down, one at a time", () => {
    const at = () => firstProblem(draftStore.get())?.field;
    expect(at()).toBe("you.name");
    change({ you: ready.you });
    expect(at()).toBe("phone");
    change({ phone: ready.phone });
    expect(at()).toBe("other.0.name");
    change({ others: ready.others });
    expect(at()).toBe("emergency.name");
    change({ emergency: { ...ready.emergency, phone: "9876543210" } });
    expect(firstProblem(draftStore.get())).toMatchObject({ field: "emergency.phone", text: expect.stringContaining("your own") });
    change({ emergency: ready.emergency });
    expect(at()).toBe("terms");
    change({ terms: true });
    expect(at()).toBeUndefined();
  });

  it("asks every age, keeps to 12 and up, under-18s with an adult, and asks for insurance abroad", () => {
    change({ ...ready, you: { ...ready.you, age: "" } });
    expect(firstProblem(draftStore.get())).toMatchObject({ field: "you.age", text: "Add your age." });
    change({ you: ready.you, others: [{ ...nobody, name: "Ravi Rao", age: "9" }] });
    expect(firstProblem(draftStore.get())).toMatchObject({ field: "other.0.age", text: expect.stringContaining("12 or older") });
    change({ you: { ...ready.you, age: "16" }, others: [{ ...nobody, name: "Ravi Rao", age: "15" }] });
    expect(firstProblem(draftStore.get())).toMatchObject({ field: "you.age", text: expect.stringContaining("parent or guardian") });
    change({ you: ready.you, others: ready.others });
    expect(firstProblem(draftStore.get(), true)?.field).toBe("insured");
    change({ insured: true });
    expect(firstProblem(draftStore.get(), true)).toBeNull();
  });

  it("takes Indian numbers however they are typed, and foreign ones with a code", () => {
    for (const ok of ["9876543210", "+91 98765 43210", "09876543210", "+971 50 123 4567"]) expect(isPhone(ok)).toBe(true);
    for (const no of ["98765", "1234567890", "98765432101234", "abc"]) expect(isPhone(no)).toBe(false);
    expect(samePhone("+91 98765 43210", "09876543210")).toBe(true);
  });

  it("keeps people who were typed in when the count goes down and up", () => {
    setCount(4);
    change({ others: draftStore.get().others.map((_, i) => ({ ...nobody, name: `P${i}` })) });
    setCount(2);
    expect(manifest(draftStore.get())).toHaveLength(2);
    setCount(4);
    expect(draftStore.get().others.map((o) => o.name)).toEqual(["P0", "P1", "P2"]);
  });

  it("uses one key for the same details and a new one when they change", () => {
    const a = keyFor("same");
    expect(keyFor("same")).toBe(a);
    expect(keyFor("other")).not.toBe(a);
  });

  it("asks again about the terms and rooms for another trip, and keeps the people", () => {
    startDraft("spiti", "d1");
    change({ ...ready, room: "single" });
    startDraft("goa", "d9");
    expect(draftStore.get()).toMatchObject({ trip: "goa", room: "twin", terms: false, phone: ready.phone });
  });

  it("sends clean names, the lead first, and leaves out what wasn't given", () => {
    change(ready);
    expect(manifest(draftStore.get())).toEqual([
      { fullName: "Asha Rao", age: 31, gender: "female", isLead: true },
      { fullName: "Ravi Rao", age: 33, isLead: false },
    ]);
  });
});
