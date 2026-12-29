import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { REFUND_TIERS, COOLING_HOURS, COOLING_MIN_DAYS, daysUntil, refundTerms, tierLabel } from "@/lib/cancellation-policy";
import { rupees } from "~/lib/money";
import { clock } from "~/lib/plan";
import type { CatalogueTrip, OpenDate } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Fold } from "~/ui/Fold";
import { Txt } from "~/ui/Txt";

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

/** The site's "Day by day": every day as a line that opens, the first one open. */
export function Plan({ trip }: { trip: CatalogueTrip }) {
  return (
    <Section title="Day by day">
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

/** The site's questions; under them, what one seat on this date gets back if plans change. */
export function Questions({ trip, date }: { trip: CatalogueTrip; date?: OpenDate }) {
  return (
    <Section title="Questions about this trip">
      <View>
        {trip.faqs.map((f) => (
          <Fold key={f.q} title={f.q}>
            <Txt tone="soft">{f.a}</Txt>
          </Fold>
        ))}
      </View>
      {date ? <IfYouCancel date={date} /> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.l },
  rows: { gap: space.m },
  row: { flexDirection: "row", gap: space.m },
  time: { width: 68 },
  fill: { flex: 1 },
  cancel: { marginTop: space.m, padding: space.l, borderRadius: radius.panel, backgroundColor: color.sunk, gap: space.m },
  tier: { flexDirection: "row", gap: space.m, alignItems: "baseline" },
});
