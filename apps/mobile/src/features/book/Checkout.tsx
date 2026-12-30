import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactNode } from "react";
import { BackHandler, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COOLING_HOURS, POLICY_SUMMARY, daysUntil, COOLING_MIN_DAYS } from "@/lib/cancellation-policy";
import { dateSpan } from "@/lib/leave";
import { api } from "~/lib/api";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import type { Guest } from "~/lib/session";
import { openPage } from "~/lib/openPage";
import { isAbroad, isOwnWay, splitName, type CatalogueTrip, type OpenDate, type OriginCity } from "~/lib/trips";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { Choice } from "~/ui/Choice";
import { Field } from "~/ui/Field";
import { Press } from "~/ui/Press";
import { Say } from "~/ui/Say";
import { Txt } from "~/ui/Txt";
import { usePlaces } from "~/ui/usePlaces";
import { leftCheckout } from "../notify/looked";
import { realName } from "../account/profile";
import { TripPhoto } from "../TripPhoto";
import { change, draftStore, nobody, type Person } from "./draft";
import { AgeAndGender, FillIn, type SavedPerson } from "./PersonFields";
import { firstProblem, total, type FieldId } from "./rules";
import { usePay } from "./usePay";

const read = (path: string) => void openPage(path);

/** One page, top to bottom: who is going, who to call, what it costs. The total and the button stay in reach. */
export function Checkout({ trip, date, guest, city, onBack }: { trip: CatalogueTrip; date: OpenDate; guest: Guest; city: OriginCity; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { ratio } = useFrame();
  const { data } = useCatalogue();
  const { pay, step, trouble, clearTrouble, busy, draft } = usePay();
  const saved = useQuery({ queryKey: ["mine", "people"], queryFn: ({ signal }) => api<{ travellers: SavedPerson[] }>("/api/user/travellers", { signal }), staleTime: 5 * 60_000 });
  const people = saved.data?.travellers.slice(0, 6) ?? [];
  const [wrong, setWrong] = useState<{ field: FieldId; text: string } | null>(null);
  const { scroll, mark, keep, show, focus } = usePlaces();
  const [foot, setFoot] = useState(96);

  const { place } = splitName(trip.name);
  const from = data?.origins.find((o) => o.slug === date.row.city)?.name ?? "";
  const sum = total({ price: date.price, count: draft.count, room: draft.room, extra: date.row.singleSupplement });
  const photo = trip.photos[0];
  const cooling = daysUntil(date.departure.start) >= COOLING_MIN_DAYS;
  const abroad = isAbroad(trip);
  const splitting = draft.split && draft.count > 1;
  // The lead's share takes the rounding, as the site splits it.
  const each = Math.floor((sum.total * 100) / Math.max(draft.count, 1)) / 100;
  const mine = Math.round((sum.total - each * (draft.count - 1)) * 100) / 100;

  // What the account already knows, once, and never over something typed.
  useEffect(() => {
    const name = realName(guest.name, guest.email);
    if (!draft.you.name && name) change({ you: { ...draft.you, name } });
    if (!draft.phone && guest.phone) change({ phone: guest.phone });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only for the guest who just arrived
  }, [guest.id]);

  // Any way out counts: Back, a swipe, the phone's own button. A finished booking has cleared the draft by then.
  useEffect(
    () => () => {
      const d = draftStore.get();
      if (d.trip === trip.slug && d.departure === date.departure.id) leftCheckout(trip.slug, splitName(trip.name).place, date.departure.id);
    },
    [trip.slug, trip.name, date.departure.id]
  );

  // Leaving while a booking is on its way would hide its answer.
  useEffect(() => {
    if (!busy) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [busy]);

  const error = (id: FieldId) => (wrong?.field === id ? wrong.text : null);
  const fix = (id: FieldId) => {
    if (wrong?.field === id) setWrong(null);
    if (trouble) clearTrouble();
  };
  const setYou = (you: Person) => {
    change({ you });
    fix("you.name");
    if (wrong?.field === "you.age") setWrong(null);
  };
  const setOther = (i: number, p: Person) => {
    change({ others: draft.others.map((o, j) => (j === i ? p : o)) });
    if (wrong?.field.startsWith(`other.${i}.`)) setWrong(null);
  };

  const submit = () => {
    const problem = firstProblem(draft, abroad);
    if (problem) {
      haptic.fix();
      setWrong(problem);
      const part = problem.field.startsWith("other") ? `other.${problem.field.split(".")[1]}` : problem.field.startsWith("emergency") ? "emergency" : problem.field === "terms" || problem.field === "insured" ? "terms" : "you";
      show(problem.field, part);
      return;
    }
    setWrong(null);
    void pay(draft, date, guest, sum.total);
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <View style={[styles.bar, { paddingTop: insets.top + space.s }]}>
        <RoundButton icon="arrowLeft" label="Back" onPress={() => !busy && onBack()} />
        <Txt as="heading" accessibilityRole="header">
          Check and pay
        </Txt>
      </View>
      <KeyboardAwareScrollView ref={scroll} bottomOffset={foot + space.l} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: foot + space.gutter }}>
        <View style={styles.trip}>
          <View style={[styles.thumb, { height: 84 / ratio }]}>{photo ? <TripPhoto photo={photo} tone={trip.tone} /> : null}</View>
          <View style={styles.fill}>
            <View style={styles.tripTop}>
              <Txt as="row" style={styles.fill}>
                {place}
              </Txt>
              <Press onPress={() => router.push({ pathname: "/seats/[slug]", params: { slug: trip.slug, dep: date.departure.id, from: city, change: "1" } })} disabled={busy} hitSlop={8} accessibilityLabel="Change people or rooms" style={styles.change}>
                <Txt as="label" tone="action">
                  Change
                </Txt>
              </Press>
            </View>
            <Txt as="small" tone="soft">
              {dateSpan(date.departure.start, date.departure.end)}
              {isOwnWay(trip) || !from ? "" : `, from ${from}`}
            </Txt>
            <Txt as="small" tone="soft">
              {draft.count === 1 ? "One person" : `${draft.count} people`}, {draft.room === "single" ? "a room each" : "twin share"}
            </Txt>
          </View>
        </View>

        <Part title="You" onLayout={(e) => mark("you", e)}>
          <FillIn people={people} onPick={setYou} />
          <Field ref={(n) => keep("you.name", n)} label="Full name, as on your ID" value={draft.you.name} onChangeText={(name) => setYou({ ...draft.you, name })} error={error("you.name")} autoComplete="name" textContentType="name" autoCapitalize="words" returnKeyType="next" onSubmitEditing={() => focus("phone")} maxLength={80} editable={!busy} />
          <Field ref={(n) => keep("phone", n)} label="Mobile number" value={draft.phone} onChangeText={(phone) => (change({ phone }), fix("phone"))} error={error("phone")} placeholder="98765 43210" keyboardType="phone-pad" inputMode="tel" autoComplete="tel" textContentType="telephoneNumber" maxLength={20} editable={!busy} />
          <AgeAndGender person={draft.you} onChange={setYou} who="you" error={error("you.age")} />
          <Check on={draft.whatsapp} onChange={(whatsapp) => change({ whatsapp })} label="Send updates about this booking on WhatsApp">
            <Txt>Updates about this booking on WhatsApp</Txt>
          </Check>
          <Txt as="small" tone="muted">
            Your booking and invoice go to {guest.email}.
          </Txt>
        </Part>

        {Array.from({ length: draft.count - 1 }, (_, i) => {
          const p = draft.others[i] ?? nobody;
          const id: FieldId = `other.${i}.name`;
          return (
            <Part key={i} title={`Traveller ${i + 2}`} onLayout={(e) => mark(`other.${i}`, e)}>
              <FillIn people={people} onPick={(next) => setOther(i, next)} />
              <Field ref={(n) => keep(id, n)} label="Full name, as on their ID" value={p.name} onChangeText={(name) => setOther(i, { ...p, name })} error={error(id)} autoComplete="off" autoCapitalize="words" maxLength={80} editable={!busy} />
              <AgeAndGender person={p} onChange={(next) => setOther(i, next)} who={`traveller ${i + 2}`} error={error(`other.${i}.age`)} />
            </Part>
          );
        })}

        <Part title="Someone we can call" note="Not on this trip. Your host calls them only if something happens." onLayout={(e) => mark("emergency", e)}>
          <Field ref={(n) => keep("emergency.name", n)} label="Their name" value={draft.emergency.name} onChangeText={(name) => (change({ emergency: { ...draft.emergency, name } }), fix("emergency.name"))} error={error("emergency.name")} autoComplete="off" autoCapitalize="words" maxLength={80} editable={!busy} />
          <Field ref={(n) => keep("emergency.phone", n)} label="Their number" value={draft.emergency.phone} onChangeText={(phone) => (change({ emergency: { ...draft.emergency, phone } }), fix("emergency.phone"))} error={error("emergency.phone")} keyboardType="phone-pad" inputMode="tel" autoComplete="off" maxLength={20} editable={!busy} />
          <Field label="How you know them" hint="Optional" value={draft.emergency.relation} onChangeText={(relation) => change({ emergency: { ...draft.emergency, relation } })} autoCapitalize="sentences" maxLength={40} editable={!busy} />
        </Part>

        {draft.count > 1 ? (
          <Part title="Who pays">
            <Choice on={!draft.split} onPick={() => change({ split: false })} title="I pay for everyone" detail="One payment now" right={rupees(sum.total)} />
            <Choice
              on={draft.split}
              onPick={() => change({ split: true })}
              title="Each of us pays our share"
              detail="You pay yours now, which holds the seats. Each friend gets a link to pay theirs within 48 hours; after that, you pay what’s left."
              right={`${rupees(each)} each`}
            />
          </Part>
        ) : null}

        <Part title="What you pay">
          <Line k={`${draft.count} ${draft.count === 1 ? "person" : "people"} at ${rupees(date.price)}`} v={rupees(sum.seats)} />
          {sum.rooms > 0 ? <Line k="A room each" v={rupees(sum.rooms)} /> : null}
          <Line k="Taxes and fees" v="Included" />
          <View style={styles.rule} />
          <Line k="Total" v={rupees(sum.total)} strong />
          <Txt as="small" tone="muted">
            {cooling ? `Change your mind within ${COOLING_HOURS} hours and all of it comes back. ` : ""}
            {POLICY_SUMMARY}.
          </Txt>
        </Part>

        <View style={styles.terms} onLayout={(e) => mark("terms", e)}>
          {abroad ? (
            <View style={styles.insured}>
              <Check on={draft.insured} onChange={(insured) => (change({ insured }), fix("insured"))} label="Everyone on this booking will have travel insurance with medical and evacuation cover" wrong={error("insured") !== null}>
                <Txt>Everyone on this booking will have travel insurance with medical and evacuation cover for the whole trip.</Txt>
              </Check>
              <Txt as="small" tone="muted" style={styles.wrong}>
                Required on trips abroad. Any visa fee is yours to pay.
              </Txt>
              <Say text={error("insured")} style={styles.wrong} />
            </View>
          ) : null}
          <Check on={draft.terms} onChange={(terms) => (change({ terms }), fix("terms"))} label="I agree to the cancellation policy and the terms" wrong={error("terms") !== null}>
            <Txt>
              I agree to the{" "}
              <Txt as="strong" style={styles.link} accessibilityRole="link" onPress={() => read("policies/cancellation")}>
                cancellation policy
              </Txt>{" "}
              and the{" "}
              <Txt as="strong" style={styles.link} accessibilityRole="link" onPress={() => read("terms")}>
                terms
              </Txt>
              .
            </Txt>
          </Check>
          <Say text={error("terms")} style={styles.wrong} />
        </View>
      </KeyboardAwareScrollView>

      <View onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={[styles.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
        {trouble ? (
          <View style={styles.trouble} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <Txt as="small" style={styles.fill}>
              {trouble.text}
            </Txt>
            {trouble.next === "seats" ? (
              <Press onPress={() => router.push({ pathname: "/seats/[slug]", params: { slug: trip.slug, dep: date.departure.id, from: city, change: "1" } })} style={styles.change}>
                <Txt as="label">Change</Txt>
              </Press>
            ) : null}
          </View>
        ) : null}
        <View style={styles.pay}>
          <View style={styles.fill}>
            <Txt as="title">{rupees(splitting ? mine : sum.total)}</Txt>
            <Txt as="small" tone="muted" numberOfLines={1} accessibilityLiveRegion="polite">
              {step === "booking" ? "Holding your seats" : step === "paying" ? "Confirming" : splitting ? `Your share of ${rupees(sum.total)}. Demo, no charge` : "Demo, no charge"}
            </Txt>
          </View>
          <Button label={splitting ? "Pay my share" : "Pay"} busyLabel={step === "paying" ? "Confirming your booking" : "Holding your seats"} busy={busy} onPress={submit} style={styles.go} />
        </View>
      </View>
    </View>
  );
}

function Part({ title, note, children, onLayout }: { title: string; note?: string; children: ReactNode; onLayout?: (e: LayoutChangeEvent) => void }) {
  return (
    <View style={styles.part} onLayout={onLayout}>
      <View style={styles.head}>
        <Txt as="title" accessibilityRole="header">
          {title}
        </Txt>
        {note ? <Txt tone="muted">{note}</Txt> : null}
      </View>
      {children}
    </View>
  );
}

function Line({ k, v, strong = false }: { k: string; v: string; strong?: boolean }) {
  return (
    <View style={styles.line} accessible accessibilityLabel={`${k}: ${v}`}>
      <Txt as={strong ? "row" : "body"} tone={strong ? "ink" : "soft"} style={styles.fill}>
        {k}
      </Txt>
      <Txt as={strong ? "row" : "strong"}>{v}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  bar: { flexDirection: "row", alignItems: "center", gap: space.m, paddingHorizontal: space.gutter, paddingBottom: space.s },
  trip: { flexDirection: "row", alignItems: "center", gap: space.l, marginHorizontal: space.gutter, marginTop: space.s, padding: space.m, borderRadius: radius.panel, backgroundColor: color.sky },
  thumb: { width: 84, borderRadius: radius.photo, overflow: "hidden" },
  tripTop: { flexDirection: "row", alignItems: "center", marginTop: -space.s },
  fill: { flex: 1 },
  change: { minHeight: 44, justifyContent: "center", paddingHorizontal: space.s },
  part: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.m },
  head: { gap: space.xs, marginBottom: space.s },
  line: { flexDirection: "row", alignItems: "baseline", gap: space.l },
  rule: { height: 1, backgroundColor: color.line, marginVertical: space.xs },
  terms: { paddingHorizontal: space.gutter, paddingTop: space.gutter },
  insured: { gap: space.xs, marginBottom: space.l },
  link: { textDecorationLine: "underline" },
  wrong: { paddingLeft: 32 },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: space.m, backgroundColor: color.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  pay: { flexDirection: "row", alignItems: "center", gap: space.m },
  go: { minWidth: 160 },
  trouble: { flexDirection: "row", alignItems: "center", gap: space.s, marginBottom: space.m, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.field, backgroundColor: color.rose },
});
