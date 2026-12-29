import { useState, type ReactNode } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Star } from "~/ui/Stars";
import { TripPhoto } from "../TripPhoto";
import { REFUND_TIERS, COOLING_HOURS, COOLING_MIN_DAYS, daysUntil, refundTerms, tierLabel } from "@/lib/cancellation-policy";
import { rupees } from "~/lib/money";
import { clock } from "~/lib/plan";
import type { CatalogueTrip, OpenDate } from "~/lib/trips";
import { color, radius, space, TAP } from "~/theme/tokens";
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

/** Stops shown on a day card before "See all". */
const PREVIEW = 4;

/**
 * The site's "Day by day" on a phone: the days run down a red line, each a card
 * with its own photo, its first stops, and the day in full a tap away.
 */
export function Plan({ trip }: { trip: CatalogueTrip }) {
  const { width } = useWindowDimensions();
  const photoWidth = width - space.gutter * 2 - RAIL;
  return (
    <Section title="Day by day">
      <View style={styles.days}>
        <View style={styles.line} />
        {trip.itinerary.map((day, i) => (
          <DayCard key={day.day} trip={trip} day={day} photo={trip.photos.length ? trip.photos[i % trip.photos.length] : undefined} photoWidth={photoWidth} />
        ))}
      </View>
    </Section>
  );
}

type Day = CatalogueTrip["itinerary"][number];

function DayCard({ trip, day, photo, photoWidth }: { trip: CatalogueTrip; day: Day; photo?: CatalogueTrip["photos"][number]; photoWidth: number }) {
  const [full, setFull] = useState(false);
  const rows = full ? day.rows : day.rows.slice(0, PREVIEW);
  return (
    <View style={styles.day}>
      <View style={styles.dot}>
        <View style={styles.dotIn} />
      </View>
      <View style={styles.dayCard}>
        {photo ? (
          <View style={[styles.strip, { height: Math.round(photoWidth * 0.4) }]}>
            <TripPhoto photo={photo} tone={trip.tone} width={photoWidth} />
          </View>
        ) : null}
        <View style={styles.dayBody}>
          <Txt as="kicker" tone="muted">
            Day {day.day}
          </Txt>
          <Txt as="title">{day.title}</Txt>
          <View style={styles.rows}>
            {rows.map((row) => {
              const star = row.kind === "experience";
              return (
                <View key={`${row.time}${row.title}`} style={styles.row} accessible accessibilityLabel={`${clock(row.time)}. ${row.title}${star ? ", a highlight" : ""}. ${full && row.line ? row.line : ""}`}>
                  <Txt as="smallStrong" tone="muted" style={styles.time}>
                    {row.time}
                  </Txt>
                  <View style={styles.fill}>
                    <Txt as={star ? "strong" : "body"} tone={star ? "ink" : "soft"}>
                      {row.title}
                    </Txt>
                    {full && row.line ? (
                      <Txt as="small" tone="muted">
                        {row.line}
                      </Txt>
                    ) : null}
                  </View>
                  {star ? <Star size={12} /> : null}
                </View>
              );
            })}
          </View>
          <Press onPress={() => setFull(!full)} accessibilityState={{ expanded: full }} accessibilityLabel={`${full ? "Show less" : "See the day in full"} for day ${day.day}`} style={styles.seeAll}>
            <Txt as="strong">{full ? "Show less" : day.rows.length > PREVIEW ? `See all ${day.rows.length} stops` : "See the day in full"}</Txt>
            <View style={full ? styles.up : null}>
              <Icon name={full ? "chevronDown" : "arrowRight"} size={14} />
            </View>
          </Press>
        </View>
      </View>
    </View>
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

/** Room on the left for the line and its dots. */
const RAIL = 38;
const DOT = 24;

const styles = StyleSheet.create({
  section: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.l },
  days: { gap: space.l, paddingLeft: RAIL },
  line: { position: "absolute", left: DOT / 2 - 1, top: 28, bottom: 40, width: 2, backgroundColor: color.action },
  day: {},
  dot: { position: "absolute", left: -RAIL, top: 18, width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 2, borderColor: color.action, backgroundColor: color.surface, alignItems: "center", justifyContent: "center" },
  dotIn: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.action },
  dayCard: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, backgroundColor: "#ffffff", overflow: "hidden" },
  strip: { backgroundColor: color.sunk, overflow: "hidden" },
  dayBody: { padding: space.l, gap: space.m },
  seeAll: { flexDirection: "row", alignItems: "center", gap: space.s, alignSelf: "flex-start", minHeight: TAP },
  up: { transform: [{ rotate: "180deg" }] },
  rows: { gap: space.m },
  row: { flexDirection: "row", gap: space.m },
  time: { width: 68 },
  fill: { flex: 1 },
  cancel: { marginTop: space.m, padding: space.l, borderRadius: radius.panel, backgroundColor: color.sunk, gap: space.m },
  tier: { flexDirection: "row", gap: space.m, alignItems: "baseline" },
});
