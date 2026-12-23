/** Keeps the phone, the account and the reminders agreeing, and opens the right screen on a tap. */
import { router, usePathname, type Href } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { isAppPath } from "@/lib/push/rules";
import type { CatalogueTrip } from "~/lib/trips";
import { api } from "~/lib/api";
import { useCatalogue } from "~/lib/catalogue";
import { queryClient } from "~/lib/query";
import { report } from "~/lib/report";
import { currentGuest, finishLeaving, phoneKey, useGuest } from "~/lib/session";
import { createStore } from "~/lib/store";
import { toast } from "~/ui/toast";
import { placeOf, useBookings, type Booking } from "../booked/bookings";
import { withGuest } from "../signin/ask";
import { useChoices } from "./choices";
import { evenings } from "./evenings";
import { address, allowed, askPhone, clearPhone, listen, setReminders, type Allowed, type Opened } from "./phone";

/** Null until the phone has answered. */
export const allowedStore = createStore<Allowed | null>(null);

/** What the site last heard, so it isn't told the same thing on every launch. */
let told: string | null = null;

/** Tells the site where to reach this phone, or that it may not any more. */
async function register() {
  const state = await allowed();
  allowedStore.set(state);
  const guest = currentGuest();
  if (!guest) return;
  try {
    const refreshToken = await phoneKey();
    if (!refreshToken) return;
    const at = state === "yes" ? await address() : null;
    const now = `${guest.id}:${at?.token ?? "none"}`;
    if (now === told || (!at && told === null && state === "ask")) return;
    await api("/api/user/push", at ? { method: "PUT", body: { refreshToken, ...at } } : { method: "DELETE", body: { refreshToken } });
    told = now;
  } catch (e) {
    // It tries again the next time the app opens.
    report(e, { where: "notify.register" });
  }
}

/** The phone's own question. Only ever after ours, so it's never a surprise. */
export async function turnOn(): Promise<Allowed> {
  const state = await askPhone();
  allowedStore.set(state);
  if (state === "yes") void register();
  return state;
}

/** On the way out: nothing scheduled, nothing left on the lock screen. The site drops the phone with the session. */
export async function forgetPhone() {
  told = null;
  await clearPhone().catch((e) => report(e, { where: "notify.clear" }));
}

const going = (bookings: Booking[], trips: CatalogueTrip[]) =>
  bookings.flatMap((b) => {
    if (b.status !== "CONFIRMED") return [];
    const { trip, departure } = placeOf(b, trips);
    return trip && departure ? [{ number: b.bookingNumber, trip, departure }] : [];
  });

function open({ path, action }: Opened) {
  // Written by our own site, and still checked: a notification can only open a screen of the app.
  if (!isAppPath(path)) return;
  if (action === "mute") {
    const trip = path.split("/")[2]?.split("?")[0];
    void api("/api/user/looked", { method: "PATCH", body: { trip, muted: true } })
      .then(() => toast("No more about that trip."))
      .catch((e) => (report(e, { where: "notify.mute" }), toast("We couldn’t mute that trip. You can turn these off in Account.")));
    return;
  }
  void queryClient.invalidateQueries({ queryKey: ["mine"] });
  const go = () => router.push(path as Href);
  if (/^\/(trip)\//.test(path)) go();
  else withGuest(path.startsWith("/help") ? "help" : path.startsWith("/checkout") ? "book" : "trips", go);
}

/** Once, at the root of the app. */
export function useNotifications(ready: boolean) {
  const guest = useGuest();
  const bookings = useBookings();
  const { data } = useCatalogue();
  const travel = useChoices().data?.travel ?? true;
  const state = allowedStore.useValue();
  const here = useRef("");
  const path = usePathname();
  useEffect(() => {
    here.current = path;
  }, [path]);

  useEffect(() => {
    if (!ready || guest === undefined) return;
    void finishLeaving();
    void register();
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      void finishLeaving();
      void register();
    });
    return () => sub.remove();
  }, [ready, guest]);

  useEffect(() => {
    if (!ready || guest === undefined) return;
    return listen({
      arrived: (to) => {
        // It's news, so what's on the screen may be old now.
        void queryClient.invalidateQueries({ queryKey: ["mine"] });
        // No banner about the very thing they're looking at.
        return here.current !== to.split("?")[0];
      },
      tapped: open,
    });
  }, [ready, guest]);

  const list = bookings.data;
  const trips = data?.trips;
  useEffect(() => {
    if (state !== "yes" || !list || !trips) return;
    setReminders(travel ? evenings(going(list, trips)) : []).catch((e) => report(e, { where: "notify.reminders" }));
  }, [state, list, trips, travel]);
}
