import { router } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { leavesOn } from "@/lib/leave";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { isOwnWay, leaveText, type CatalogueTrip, type OpenDate, type OriginCity } from "~/lib/trips";
import { color, space, TAP } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { askStore } from "~/ui/Select";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "08–13 Jan 2027", or "28 Jan–02 Feb 2027", as the site writes a date row. */
function span(start: string, end: string): string {
  const [y, sm, sd] = start.split("-");
  const [, em, ed] = end.split("-");
  const mon = (m: string) => MONTH[Number(m) - 1];
  return sm === em ? `${sd}–${ed} ${mon(sm)} ${y}` : `${sd} ${mon(sm)}–${ed} ${mon(em)} ${y}`;
}

/** The site's second line: when you set off and what it costs in leave. */
function leaveLine(trip: CatalogueTrip, d: OpenDate, cityName: string): string {
  const leave = `${d.leave === 0 ? "no leave needed" : leaveText(d.leave).toLowerCase()}${d.holiday ? `, over ${d.holiday}` : ""}`;
  const on = isOwnWay(trip) ? null : leavesOn(d.departure.start, trip.transit?.[d.row.city]?.[0]?.depart);
  return on ? `You leave ${cityName} ${on}, ${leave}` : leave.charAt(0).toUpperCase() + leave.slice(1);
}

const plusDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const flat = (iso: string) => iso.replace(/-/g, "");

/** The next date as an all-day entry in the phone's calendar, the way the site's button adds it. */
function addToCalendar(trip: CatalogueTrip, d: OpenDate) {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `One X Destiny: ${trip.name}`,
    dates: `${flat(d.departure.start)}/${flat(plusDay(d.departure.end))}`,
    details: `Departure dates for ${trip.name} with One X Destiny. https://onexdestiny.vercel.app/trips/${trip.slug}/`,
  });
  Linking.openURL(`https://calendar.google.com/calendar/render?${q.toString()}`).catch(() => toast("Couldn’t open your calendar. Try again in a moment."));
}

/**
 * The site's dates: the next one as a row, the rest behind "See more dates", then
 * the twin-share line and the calendar button. A row picks that date for the price bar.
 */
export function DateStrip({ dates, picked, onPick, trip, city, cities, onCity }: { dates: OpenDate[]; picked: OpenDate | undefined; onPick: (d: OpenDate) => void; trip: CatalogueTrip; city: OriginCity; cities: OriginCity[]; onCity: (c: OriginCity) => void }) {
  const { data } = useCatalogue();
  const [all, setAll] = useState(false);
  const nameOf = (c: OriginCity) => data?.origins.find((o) => o.slug === c)?.name ?? "";
  const cityName = nameOf(city);
  const ownWay = isOwnWay(trip);

  if (dates.length === 0)
    return (
      <View style={styles.none}>
        <Txt tone="muted">{ownWay ? "No open dates right now." : `No open dates from ${cityName} right now.`} Call us and we’ll tell you when the next ones open.</Txt>
      </View>
    );

  const [first, ...rest] = dates;
  const next = dates.find((d) => !d.full) ?? first;
  const row = (d: OpenDate) => {
    const on = d.departure.id === picked?.departure.id;
    const seats = d.full ? "Full" : `${d.seats} ${d.seats === 1 ? "seat" : "seats"} left`;
    const from = ownWay ? "Own way" : `From ${nameOf(d.row.city)}`;
    return (
      <Press
        key={d.departure.id}
        disabled={d.full}
        give={0.985}
        onPress={() => {
          if (!on) haptic.tick();
          onPick(d);
        }}
        accessibilityRole="radio"
        accessibilityState={{ checked: on, disabled: d.full }}
        accessibilityLabel={`${span(d.departure.start, d.departure.end)}. ${trip.days} days. ${from}. ${seats}. ${leaveLine(trip, d, cityName)}. ${rupees(d.price)} per person`}
        style={[styles.card, on && styles.on, d.full && styles.full]}
      >
        <View style={styles.fill}>
          <Txt as="strong" style={styles.upper}>
            {span(d.departure.start, d.departure.end)}
          </Txt>
          <Txt as="small" tone="muted">
            {trip.days} days · {from} · {seats}
          </Txt>
          <Txt as="small" tone="muted">
            {leaveLine(trip, d, cityName)}
          </Txt>
        </View>
        <Txt as="strong" style={styles.tabular}>
          {rupees(d.price)}
        </Txt>
      </Press>
    );
  };

  return (
    <View style={styles.wrap}>
      {/* One city is a fact. More than one is a choice. */}
      {!ownWay && cities.length > 1 ? (
        <Press
          onPress={() => {
            askStore.set({ title: "Leaving from", value: city, options: cities.map((c) => ({ value: c, label: nameOf(c) })), pick: (c) => onCity(c as OriginCity) });
            router.push("/choose");
          }}
          accessibilityLabel={`Leaving from ${cityName}. Change the city`}
          style={styles.city}
        >
          <Txt as="small" tone="muted">
            Leaving from
          </Txt>
          <Txt as="smallStrong">{cityName}</Txt>
          <Icon name="chevronDown" size={14} />
        </Press>
      ) : null}
      {row(first)}
      {all ? rest.map(row) : null}
      {rest.length ? (
        <Press onPress={() => setAll(!all)} accessibilityState={{ expanded: all }} style={styles.more}>
          <Txt as="strong">{all ? "See fewer dates" : `See ${rest.length} more ${rest.length === 1 ? "date" : "dates"}`}</Txt>
          <View style={all ? styles.flip : null}>
            <Icon name="chevronDown" size={14} />
          </View>
        </Press>
      ) : null}
      <View style={styles.foot}>
        <Txt as="small" tone="muted">
          Prices are per person, twin share.
        </Txt>
        <Press onPress={() => addToCalendar(trip, next)} accessibilityRole="button" style={styles.calendar}>
          <Icon name="calendar" size={16} />
          <Txt as="smallStrong">Add next date to calendar</Txt>
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.m },
  none: { paddingVertical: space.s },
  city: { flexDirection: "row", alignItems: "center", gap: space.s, alignSelf: "flex-start", minHeight: TAP },
  card: { flexDirection: "row", alignItems: "center", gap: space.l, paddingHorizontal: space.l, paddingVertical: space.l, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, backgroundColor: "#ffffff" },
  on: { borderWidth: 2, borderColor: color.ink, paddingHorizontal: space.l - 1.5, paddingVertical: space.l - 1.5 },
  full: { opacity: 0.5 },
  fill: { flex: 1, gap: 2 },
  upper: { textTransform: "uppercase", fontVariant: ["tabular-nums"] },
  tabular: { fontVariant: ["tabular-nums"] },
  more: { flexDirection: "row", alignItems: "center", gap: space.s, alignSelf: "flex-start", minHeight: TAP },
  flip: { transform: [{ rotate: "180deg" }] },
  foot: { gap: space.xs },
  calendar: { flexDirection: "row", alignItems: "center", gap: space.s, alignSelf: "flex-start", minHeight: TAP },
});
