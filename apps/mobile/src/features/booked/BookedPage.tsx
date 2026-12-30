import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { dateSpan } from "@/lib/leave";
import type { TripTone } from "@/lib/trip-stage";
import { api, explain } from "~/lib/api";
import { call } from "~/lib/call";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { usePull } from "~/lib/pull";
import { report } from "~/lib/report";
import { PHONE } from "~/lib/site";
import { splitName } from "~/lib/trips";
import { between } from "~/morph/math";
import { Arrive, useDragBack, useMorph } from "~/morph/target";
import { useFrame } from "~/theme/frame";
import { BASE } from "~/theme/motion";
import { color, radius, space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { RowLink } from "~/ui/RowLink";
import { Ghost } from "~/ui/States";
import { useParts } from "~/ui/later";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";
import { AskCard } from "../notify/AskCard";
import { shareTrip } from "../trip/shareTrip";
import { TripHero } from "../trip/TripHero";
import { DayByDay } from "../trip/TripSections";
import { namesOf, placeOf, useDocs, viewOf, type Booking } from "./bookings";
import { Steps } from "./Steps";
import { SplitPart, usePayShare } from "./SplitPart";

const GROUND: Record<TripTone, string> = { rose: color.rose, honey: color.honey, sage: color.sage, sky: color.sky, night: color.ink, cream: color.sunk };

/** Fetches the booking again. With `throwOnError`, a failure throws instead of passing quietly. */
type Refresh = (opts?: { throwOnError: boolean }) => Promise<unknown>;

/** A booked trip: what happens next in one sentence, then where things stand, then the plan and the papers. */
export function BookedPage({ booking, fresh, refresh }: { booking: Booking; /** They paid a moment ago. */ fresh: boolean; refresh: Refresh }) {
  const insets = useSafeAreaInsets();
  const { hero } = useFrame();
  const { t, scroll, close, settled } = useMorph();
  // What happens next comes with the photo; the plan and the papers are built once it has landed.
  const parts = useParts(3, 0, settled);
  const { page, edge } = useDragBack();
  const { data } = useCatalogue();
  const docs = useDocs(booking);
  const [dark, setDark] = useState(false);

  const { trip, departure } = placeOf(booking, data?.trips);
  const view = viewOf(booking, data?.trips, docs.data);
  const place = splitName(trip?.name ?? booking.package?.name.split(" · ")[0] ?? "Your trip").place;
  const dates = departure ? dateSpan(departure.start, departure.end) : "";
  const waiting = booking.status === "CONFIRMED" && docs.isPending;
  const night = view.tone === "night";

  const barHeight = insets.top + 60;
  const turn = trip ? hero - barHeight - 170 : 0;
  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  const solid = useAnimatedStyle(() => ({ opacity: between(scroll.get(), turn, turn + 36) }));
  const chrome = useAnimatedStyle(() => ({ opacity: between(t.get(), 0.3, 0.9) }));
  useAnimatedReaction(
    () => scroll.get() > turn + 18,
    (now, before) => {
      if (now !== before) scheduleOnRN(setDark, now);
    }
  );

  const { pulling, refresh: pull } = usePull(() => Promise.all([refresh({ throwOnError: true }), booking.status === "CONFIRMED" ? docs.refetch({ throwOnError: true }) : null]));
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(booking.bookingNumber);
      haptic.tick();
      toast("Booking number copied");
    } catch (e) {
      report(e, { where: "booked.copy" });
      toast(`We couldn’t copy it. Your booking number is ${booking.bookingNumber}.`);
    }
  };
  const title = fresh && view.stage !== "act" ? `You’re going to ${place}.` : view.title;

  return (
    <GestureDetector gesture={edge}>
      <View style={styles.fill} collapsable={false}>
        <StatusBar style={trip && !dark ? "light" : "dark"} />
        <GestureDetector gesture={page}>
          <Animated.ScrollView
            onScroll={onScroll}
            scrollEventThrottle={16}
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}
            refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} colors={[color.action]} progressViewOffset={barHeight} />}
          >
            {trip ? <TripHero trip={trip} words={{ place, dates }} /> : <View style={{ height: barHeight }} />}
            <Arrive style={styles.body}>
              <View style={[styles.panel, { backgroundColor: GROUND[view.tone] }]} accessibilityLiveRegion="polite">
                {fresh ? <Settled place={place} /> : null}
                <Txt as="title" accessibilityRole="header" tone={night ? "cream" : "ink"}>
                  {title}
                </Txt>
                <Txt tone={night ? "creamDim" : "soft"}>{view.lead}</Txt>
                <NextAct booking={booking} stage={view.stage} slug={trip?.slug} refresh={refresh} />
              </View>

              {parts > 0 && booking.status === "CONFIRMED" && view.stage !== "done" && !waiting ? (
                <AskCard what={docs.data ? `When a ${docs.data.visa ? "passport or visa" : "document"} is due, when to set off, and if anything changes.` : "When to set off, what each morning starts with, and if anything changes."} />
              ) : null}

              {parts > 0 && booking.split && !["CANCELLED", "EXPIRED", "REFUNDED"].includes(booking.status) ? (
                <View style={styles.part}>
                  <SplitPart bookingNumber={booking.bookingNumber} refresh={() => refresh()} />
                </View>
              ) : null}

              {waiting ? (
                <View style={styles.ghosts} accessible accessibilityRole="progressbar" accessibilityLabel="Checking what this trip needs">
                  {["62%", "46%", "70%"].map((w) => (
                    <Ghost key={w} style={{ height: 20, width: w as "62%" }} />
                  ))}
                </View>
              ) : view.steps.length > 0 ? (
                <View style={styles.part}>
                  <Txt as="title" accessibilityRole="header">
                    What happens next
                  </Txt>
                  <Steps steps={view.steps} />
                </View>
              ) : null}

              {parts > 1 && trip && view.stage !== "closed" ? (
                <View style={styles.part}>
                  <Txt as="title" accessibilityRole="header">
                    Day by day
                  </Txt>
                  <DayByDay trip={trip} open={view.day} now={view.now} />
                </View>
              ) : null}

              {parts > 2 ? (
              <>
              <View style={styles.part}>
                <Txt as="title" accessibilityRole="header">
                  Your booking
                </Txt>
                <Press onPress={() => void copy()} accessibilityLabel={`Booking number ${booking.bookingNumber}. Copy it`} style={styles.number}>
                  <View style={styles.grow}>
                    <Txt as="small" tone="muted">
                      Booking number
                    </Txt>
                    <Txt as="strong">{booking.bookingNumber}</Txt>
                  </View>
                  <Icon name="copy" size={20} color={color.inkMuted} />
                </Press>
                <Fact label={booking.travellers === 1 ? "Traveller" : "Travellers"}>{namesOf(booking).filter(Boolean).join(", ")}</Fact>
                <Fact label="Rooms">{booking.roomPreference === "single" ? "A room each" : "Twin share"}</Fact>
                <Fact label="Total, taxes included">{rupees(booking.totalAmount)}</Fact>
                {booking.pendingRefundAmount > 0 ? <Fact label="Refund on its way">{rupees(booking.pendingRefundAmount)}</Fact> : null}
                {booking.refundedAmount > 0 ? <Fact label={booking.latestRefund?.arn ? `Refunded, bank reference ${booking.latestRefund.arn}` : "Refunded"}>{rupees(booking.refundedAmount)}</Fact> : null}
              </View>

              <View style={styles.rows}>
                {booking.paidAmount > 0 ? <RowLink icon="invoice" title="Invoice" onPress={() => router.push({ pathname: "/invoice/[number]", params: { number: booking.bookingNumber } })} /> : null}
                {trip && view.stage !== "closed" ? <RowLink icon="upload" title="Share the trip" onPress={() => void shareTrip(trip)} /> : null}
                <RowLink icon="message" title="Ask about this trip" onPress={() => router.push({ pathname: "/help/new", params: { booking: booking.bookingNumber } })} />
                <RowLink icon="phone" title="Call us" detail={PHONE.display} onPress={() => void call()} />
                {["set", "act", "eve", "pay"].includes(view.stage) ? <RowLink icon="close" title="Cancel this trip" detail="See what you’d get back first" onPress={() => router.push({ pathname: "/cancel/[number]", params: { number: booking.bookingNumber } })} /> : null}
              </View>
              </>
              ) : null}
            </Arrive>
          </Animated.ScrollView>
        </GestureDetector>

        <View style={[styles.top, { height: barHeight, paddingTop: insets.top + space.s }]} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, styles.solid, solid]} pointerEvents="none" />
          <Animated.View style={[styles.buttons, chrome]} pointerEvents="box-none">
            <RoundButton icon="arrowLeft" label="Back" on={trip && !dark ? "photo" : "page"} onPress={close} />
            <Animated.View style={[styles.grow, solid]} pointerEvents="none">
              <Txt as="heading" numberOfLines={1}>
                {place}
              </Txt>
            </Animated.View>
          </Animated.View>
        </View>
      </View>
    </GestureDetector>
  );
}

/** The one thing to do now, when there is one. */
function NextAct({ booking, stage, slug, refresh }: { booking: Booking; stage: string; slug?: string; refresh: Refresh }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (stage === "act") return <Button label="Add documents" onPress={() => router.push({ pathname: "/documents/[number]", params: { number: booking.bookingNumber } })} style={styles.act} />;
  if (stage === "closed" && slug) return <Button label="See open dates" kind="quiet" onPress={() => router.push({ pathname: "/trip/[slug]", params: { slug } })} style={[styles.act, styles.onTone]} />;
  if (stage !== "pay") return null;
  if (booking.split) return booking.split.leadPaid ? null : <PayMyShare booking={booking} refresh={refresh} />;
  const pay = async () => {
    setBusy(true);
    try {
      await api("/api/payments/demo", { body: { bookingNumber: booking.bookingNumber, paymentChoice: "full" }, timeoutMs: 60_000 });
      haptic.done();
      toast("Paid. Your seats are confirmed.");
      await Promise.all([refresh(), client.invalidateQueries({ queryKey: ["live"] })]);
    } catch (e) {
      haptic.fix();
      toast(explain(e));
      await refresh();
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.act}>
      <Button label={`Pay ${rupees(booking.totalAmount)}`} busyLabel="Confirming your booking" busy={busy} onPress={() => void pay()} />
      <Txt as="small" tone="soft" style={styles.demo}>
        Demo checkout, no money is taken.
      </Txt>
    </View>
  );
}

/** A split booking before the lead has paid: their own share confirms the seats. */
function PayMyShare({ booking, refresh }: { booking: Booking; refresh: Refresh }) {
  const { pay, busy } = usePayShare(booking.bookingNumber, () => refresh());
  return (
    <View style={styles.act}>
      <Button label="Pay my share" busyLabel="Confirming your booking" busy={busy === "mine"} onPress={() => void pay("mine")} />
      <Txt as="small" tone="soft" style={styles.demo}>
        Demo checkout, no money is taken.
      </Txt>
    </View>
  );
}

/** The moment it is settled: a tick that lands once. */
function Settled({ place }: { place: string }) {
  const calm = useReducedMotion();
  const k = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (!calm) k.set(withDelay(280, withTiming(1, BASE)));
  }, [calm, k]);
  const style = useAnimatedStyle(() => ({ opacity: k.get(), transform: [{ scale: 0.7 + 0.3 * k.get() }] }));
  return (
    <View style={styles.settled} accessible accessibilityLabel={`Booked. ${place} is confirmed.`}>
      <Animated.View style={[styles.tick, style]}>
        <Icon name="check" size={20} color={color.cream} stroke={2.6} />
      </Animated.View>
      <Txt as="label" style={styles.ok}>
        Booked and confirmed
      </Txt>
    </View>
  );
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${children}`}>
      <Txt as="small" tone="muted">
        {label}
      </Txt>
      <Txt as="strong">{children}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1 },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: space.gutter },
  solid: { backgroundColor: color.surface },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.m },
  body: { paddingTop: space.m, gap: space.xl },
  panel: { marginHorizontal: space.gutter, padding: space.gutter, borderRadius: radius.panel, gap: space.s },
  act: { marginTop: space.m },
  onTone: { backgroundColor: color.surface },
  demo: { marginTop: space.s, textAlign: "center" },
  settled: { flexDirection: "row", alignItems: "center", gap: space.s, marginBottom: space.s },
  tick: { width: 32, height: 32, borderRadius: 16, backgroundColor: color.ok, alignItems: "center", justifyContent: "center" },
  ok: { color: color.ok },
  ghosts: { paddingHorizontal: space.gutter, gap: space.gutter },
  part: { paddingHorizontal: space.gutter, gap: space.l },
  number: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 48 },
  rows: { paddingHorizontal: space.gutter },
});
