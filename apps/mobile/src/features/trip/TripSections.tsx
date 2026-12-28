import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { REFUND_TIERS, COOLING_HOURS, COOLING_MIN_DAYS, daysUntil, refundTerms, tierLabel } from "@/lib/cancellation-policy";
import { rupees } from "~/lib/money";
import { clock, whenText } from "~/lib/plan";
import type { CatalogueTrip, OpenDate } from "~/lib/trips";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Fold } from "~/ui/Fold";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { DayChart } from "./DayChart";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt as="title" accessibilityRole="header">
        {title}
      </Txt>
      {children}
    </View>
  );
}

export function Why({ trip }: { trip: CatalogueTrip }) {
  const [all, setAll] = useState(false);
  const [first, ...more] = trip.why;
  return (
    <View style={[styles.section, styles.why]}>
      <Txt tone="soft">{first}</Txt>
      {all
        ? more.map((p) => (
            <Txt key={p} tone="soft">
              {p}
            </Txt>
          ))
        : null}
      {more.length > 0 ? (
        <Press onPress={() => setAll(!all)} accessibilityState={{ expanded: all }} style={styles.more}>
          <Txt as="strong">{all ? "Show less" : "Read more"}</Txt>
        </Press>
      ) : null}
    </View>
  );
}

export function Plan({ trip }: { trip: CatalogueTrip; date: OpenDate | undefined }) {
  return (
    <Section title="How full the days are">
      <DayChart days={trip.itinerary} pace={trip.pace} />
      <DayByDay trip={trip} open={1} />
    </Section>
  );
}

/** Every day as a line that opens. On the trip itself, today is open and what's on now stands out. */
export function DayByDay({ trip, open, now }: { trip: CatalogueTrip; open?: number | null; now?: number | null }) {
  return (
    <View>
      {trip.itinerary.map((day) => (
        <Fold key={day.day} note={`Day ${day.day}`} title={day.title} startOpen={day.day === open}>
          <View style={styles.rows}>
            {day.rows.map((row, i) => {
              const on = day.day === open && i === now;
              return (
                <View key={`${row.time}${row.title}`} style={styles.row} accessible accessibilityLabel={`${on ? "Now. " : ""}${clock(row.time)}. ${row.title}. ${row.line ?? ""}`}>
                  <Txt as={on ? "smallStrong" : "small"} tone={on ? "action" : "muted"} style={styles.time}>
                    {on ? "Now" : clock(row.time)}
                  </Txt>
                  <View style={styles.fill}>
                    <Txt as="label">{row.title}</Txt>
                    {row.line ? (
                      <Txt as="small" tone="muted">
                        {row.line}
                      </Txt>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </Fold>
      ))}
    </View>
  );
}

export function StayAndFood({ trip }: { trip: CatalogueTrip }) {
  const { stay, food } = trip;
  return (
    <Section title="Where you stay and eat">
      <View style={styles.pair}>
        <Txt as="strong">{stay.type}</Txt>
        <Txt tone="muted">{stay.room}</Txt>
        <Txt as="small" tone="muted">
          Check in {whenText(stay.checkIn)}. Check out {whenText(stay.checkOut)}.
        </Txt>
      </View>
      <View style={styles.pair}>
        <Txt as="strong">{food.summary}</Txt>
        {food.detail.map((d) => (
          <Txt key={d} tone="muted">
            {d}
          </Txt>
        ))}
      </View>
    </Section>
  );
}

export function Included({ trip, date }: { trip: CatalogueTrip; date: OpenDate | undefined }) {
  return (
    <Section title="What the price covers">
      <View style={styles.list}>
        {trip.included.map((line) => (
          <Line key={line} icon="check" ink={color.ok}>
            {line}
          </Line>
        ))}
      </View>
      <Txt as="strong">Not in the price</Txt>
      <View style={styles.list}>
        {trip.excluded.map((line) => (
          <Line key={line} icon="minus" ink={color.inkMuted}>
            {line}
          </Line>
        ))}
      </View>
      {date ? <IfYouCancel date={date} /> : null}
    </Section>
  );
}

function Line({ icon, ink, children }: { icon: "check" | "minus"; ink: string; children: string }) {
  return (
    <View style={styles.line}>
      <View style={styles.tick}>
        <Icon name={icon} size={18} color={ink} />
      </View>
      <Txt style={styles.fill}>{children}</Txt>
    </View>
  );
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** The site's own refund rules, worked out in rupees for one seat on this date. Steps already behind us are left out. */
function IfYouCancel({ date }: { date: OpenDate }) {
  const left = daysUntil(date.departure.start);
  const open = REFUND_TIERS.flatMap((tier, i) => {
    if (tier.minDays > left) return [];
    const lastDay = new Date(`${addDays(date.departure.start, -tier.minDays)}T06:00:00Z`);
    return [{ label: tierLabel(i), refund: refundTerms(date.price, date.departure.start, null, lastDay).refund }];
  });
  return (
    <View style={styles.cancel}>
      <Txt as="heading" accessibilityRole="header">
        If you change your mind
      </Txt>
      {left >= COOLING_MIN_DAYS ? <Txt tone="muted">Cancel within {COOLING_HOURS} hours of booking and you get all of it back. After that, for one seat:</Txt> : <Txt tone="muted">What you get back for one seat:</Txt>}
      {open.map((tier) => (
        <View key={tier.label} style={styles.tier} accessible accessibilityLabel={`${tier.label}: ${tier.refund > 0 ? rupees(tier.refund) : "nothing"} back`}>
          <Txt as="small" tone="soft" style={styles.fill}>
            {tier.label.replace(" before departure", " before")}
          </Txt>
          <Txt as="label" tone={tier.refund > 0 ? "ink" : "muted"}>
            {tier.refund > 0 ? rupees(tier.refund) : "Nothing"}
          </Txt>
        </View>
      ))}
    </View>
  );
}

export function Questions({ trip }: { trip: CatalogueTrip }) {
  return (
    <Section title="Before you ask">
      <View>
        {trip.faqs.map((f) => (
          <Fold key={f.q} title={f.q}>
            <Txt tone="soft">{f.a}</Txt>
          </Fold>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.l },
  why: { gap: space.m, paddingBottom: space.m },
  more: { alignSelf: "flex-start", minHeight: TAP, justifyContent: "center" },
  rows: { gap: space.m },
  row: { flexDirection: "row", gap: space.m },
  time: { width: 68 },
  fill: { flex: 1 },
  pair: { gap: space.xs },
  list: { gap: space.m },
  line: { flexDirection: "row", gap: space.m },
  tick: { height: 24, justifyContent: "center" },
  cancel: { marginTop: space.m, padding: space.l, borderRadius: radius.panel, backgroundColor: color.sunk, gap: space.m },
  tier: { flexDirection: "row", gap: space.m, alignItems: "baseline" },
});
