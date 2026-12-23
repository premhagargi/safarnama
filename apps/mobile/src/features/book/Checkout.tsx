import { useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, StyleSheet, View, type LayoutChangeEvent, type TextInput } from "react-native";
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COOLING_HOURS, POLICY_SUMMARY, daysUntil, COOLING_MIN_DAYS } from "@/lib/cancellation-policy";
import { dateSpan } from "@/lib/leave";
import { api } from "~/lib/api";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import type { Guest } from "~/lib/session";
import { sitePage } from "~/lib/site";
import { isOwnWay, splitName, type CatalogueTrip, type OpenDate } from "~/lib/trips";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Check } from "~/ui/Check";
import { Field } from "~/ui/Field";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { TripPhoto } from "../TripPhoto";
import { change, nobody, type Person } from "./draft";
import { AgeAndGender, FillIn, type SavedPerson } from "./PersonFields";
import { firstProblem, total, type FieldId } from "./rules";
import { usePay } from "./usePay";

const read = (path: string) => void WebBrowser.openBrowserAsync(sitePage(path)).catch(() => {});

/** One page, top to bottom: who is going, who to call, what it costs. The total and the button stay in reach. */
export function Checkout({ trip, date, guest, onBack }: { trip: CatalogueTrip; date: OpenDate; guest: Guest; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { ratio } = useFrame();
  const { data } = useCatalogue();
  const { pay, step, trouble, clearTrouble, busy, draft } = usePay();
  const saved = useQuery({ queryKey: ["mine", "people"], queryFn: ({ signal }) => api<{ travellers: SavedPerson[] }>("/api/user/travellers", { signal }), staleTime: 5 * 60_000 });
  const people = saved.data?.travellers.slice(0, 6) ?? [];
  const [wrong, setWrong] = useState<{ field: FieldId; text: string } | null>(null);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const [foot, setFoot] = useState(96);
  const marks = useRef(new Map<string, number>());
  const inputs = useRef(new Map<string, ComponentRef<typeof TextInput>>());

  const { place } = splitName(trip.name);
  const from = data?.origins.find((o) => o.slug === date.row.city)?.name ?? "";
  const sum = total({ price: date.price, count: draft.count, room: draft.room, extra: date.row.singleSupplement });
  const photo = trip.photos[0];
  const cooling = daysUntil(date.departure.start) >= COOLING_MIN_DAYS;

  // What the account already knows, once, and never over something typed.
  useEffect(() => {
    if (!draft.you.name && guest.name && guest.name !== guest.email.split("@")[0]) change({ you: { ...draft.you, name: guest.name } });
    if (!draft.phone && guest.phone) change({ phone: guest.phone });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only for the guest who just arrived
  }, [guest.id]);

  // Leaving while a booking is on its way would hide its answer.
  useEffect(() => {
    if (!busy) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [busy]);

  const mark = (id: string, e: LayoutChangeEvent) => void marks.current.set(id, e.nativeEvent.layout.y);
  const keep = (id: FieldId, node: ComponentRef<typeof TextInput> | null) => void (node ? inputs.current.set(id, node) : inputs.current.delete(id));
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
    const problem = firstProblem(draft);
    if (problem) {
      haptic.fix();
      setWrong(problem);
      const part = problem.field.startsWith("other") ? `other.${problem.field.split(".")[1]}` : problem.field.startsWith("emergency") ? "emergency" : problem.field === "terms" ? "terms" : "you";
      const y = marks.current.get(part);
      if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
      inputs.current.get(problem.field)?.focus();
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
              <Press onPress={() => router.push({ pathname: "/seats/[slug]", params: { slug: trip.slug, dep: date.departure.id, change: "1" } })} disabled={busy} hitSlop={8} accessibilityLabel="Change people or rooms" style={styles.change}>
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
          <Field ref={(n) => keep("you.name", n)} label="Full name, as on your ID" value={draft.you.name} onChangeText={(name) => setYou({ ...draft.you, name })} error={error("you.name")} autoComplete="name" textContentType="name" autoCapitalize="words" returnKeyType="next" onSubmitEditing={() => inputs.current.get("phone")?.focus()} maxLength={80} editable={!busy} />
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
          <Txt as="small" accessibilityLiveRegion="polite" style={styles.wrong}>
            {error("terms") ?? " "}
          </Txt>
        </View>
      </KeyboardAwareScrollView>

      <View onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={[styles.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
        {trouble ? (
          <View style={styles.trouble} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <Txt as="small" style={styles.fill}>
              {trouble.text}
            </Txt>
            {trouble.next === "seats" ? (
              <Press onPress={() => router.push({ pathname: "/seats/[slug]", params: { slug: trip.slug, dep: date.departure.id, change: "1" } })} style={styles.change}>
                <Txt as="label">Change</Txt>
              </Press>
            ) : null}
          </View>
        ) : null}
        <View style={styles.pay}>
          <View style={styles.fill}>
            <Txt as="title">{rupees(sum.total)}</Txt>
            <Txt as="small" tone="muted" numberOfLines={1} accessibilityLiveRegion="polite">
              {step === "booking" ? "Holding your seats" : step === "paying" ? "Confirming" : "Demo, no charge"}
            </Txt>
          </View>
          <Button label="Pay" busyLabel={step === "paying" ? "Confirming your booking" : "Holding your seats"} busy={busy} onPress={submit} style={styles.go} />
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
  part: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.s },
  head: { gap: space.xs, marginBottom: space.s },
  line: { flexDirection: "row", alignItems: "baseline", gap: space.l },
  rule: { height: 1, backgroundColor: color.line, marginVertical: space.xs },
  terms: { paddingHorizontal: space.gutter, paddingTop: space.gutter },
  link: { textDecorationLine: "underline" },
  wrong: { color: color.actionPressed, minHeight: 20, marginLeft: 36 },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: space.m, backgroundColor: color.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  pay: { flexDirection: "row", alignItems: "center", gap: space.m },
  go: { minWidth: 160 },
  trouble: { flexDirection: "row", alignItems: "center", gap: space.s, marginBottom: space.m, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.field, backgroundColor: color.rose },
});
