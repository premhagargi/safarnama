import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { leavesOn } from "@/lib/leave";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { isOwnWay, leaveText, type CatalogueTrip, type OpenDate, type OriginCity } from "~/lib/trips";
import { color } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Slide, Turn } from "~/ui/Slide";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";
import { look, paper } from "./look";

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
 * The site's dates: one as a row, the rest behind "See more dates", then the twin-share
 * line and the calendar button. A row picks that date for the price bar, and closed,
 * the row that shows is the one picked.
 */
export function DateStrip({ dates, picked, onPick, trip, city }: { dates: OpenDate[]; picked: OpenDate | undefined; onPick: (d: OpenDate) => void; trip: CatalogueTrip; city: OriginCity }) {
  const { data } = useCatalogue();
  const [all, setAll] = useState(false);
  const nameOf = (c: OriginCity) => data?.origins.find((o) => o.slug === c)?.name ?? "";
  const cityName = nameOf(city);
  const ownWay = isOwnWay(trip);
  const shown = picked ?? dates[0];

  if (!shown)
    return (
      <View style={styles.none}>
        <Txt style={look.text}>{ownWay ? "No open dates right now." : `No open dates from ${cityName} right now.`} Call us and we’ll tell you when the next ones open.</Txt>
      </View>
    );

  const next = dates.find((d) => !d.full) ?? shown;
  const others = dates.length - 1;
  const row = (d: OpenDate) => {
    const on = d.departure.id === shown.departure.id;
    const seats = d.full ? "Full" : `${d.seats} ${d.seats === 1 ? "seat" : "seats"} left`;
    const from = ownWay ? "Own way" : `From ${nameOf(d.row.city)}`;
    return (
      <Press
        disabled={d.full}
        give={0.985}
        onPress={() => {
          if (!on) haptic.tick();
          onPick(d);
        }}
        accessibilityRole="radio"
        accessibilityState={{ checked: on, disabled: d.full }}
        accessibilityLabel={`${span(d.departure.start, d.departure.end)}. ${trip.days} days. ${from}. ${seats}. ${leaveLine(trip, d, cityName)}. ${rupees(d.price)} per person`}
        style={[styles.card, all && on && styles.on, d.full && styles.full]}
      >
        <View style={styles.fill}>
          <Txt style={[look.textBold, look.tabular, styles.upper]}>{span(d.departure.start, d.departure.end)}</Txt>
          <Txt style={look.small}>
            {trip.days} days · {from} · {seats}
          </Txt>
          <Txt style={look.small}>{leaveLine(trip, d, cityName)}</Txt>
        </View>
        <Txt style={[look.textBold, look.tabular]}>{rupees(d.price)}</Txt>
      </Press>
    );
  };

  return (
    <View>
      <View style={styles.rows}>
        {dates.map((d) => (
          <Slide key={d.departure.id} open={all || d.departure.id === shown.departure.id} style={styles.row}>
            {row(d)}
          </Slide>
        ))}
      </View>
      {others > 0 ? (
        <Press onPress={() => setAll(!all)} accessibilityState={{ expanded: all }} style={styles.more}>
          <Txt style={look.smallBold}>{all ? "See fewer dates" : `See ${others} more ${others === 1 ? "date" : "dates"}`}</Txt>
          <Turn open={all}>
            <Icon name="chevronDown" size={14} />
          </Turn>
        </Press>
      ) : null}
      <Txt style={[look.note, styles.foot]}>Prices are per person, twin share.</Txt>
      <Press onPress={() => addToCalendar(trip, next)} hitSlop={6} style={styles.calendar}>
        <Icon name="calendar" size={16} />
        <Txt style={look.noteBold}>Add next date to calendar</Txt>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  none: { padding: 24, borderRadius: 24, borderWidth: 1, borderColor: color.paperLine, backgroundColor: paper.card },
  /** Each row brings the space above it, so a closed one leaves none behind. */
  rows: { marginTop: -12, marginHorizontal: -2 },
  row: { paddingTop: 12, paddingHorizontal: 2, paddingBottom: 1 },
  card: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 20, paddingVertical: 16, borderRadius: 20, borderWidth: 1, borderColor: color.paperLine, backgroundColor: paper.card },
  /** Only marked while there is something to choose between. The second line is a shadow, so nothing moves. */
  on: { borderColor: color.ink, boxShadow: `0 0 0 0.75px ${color.ink}` },
  full: { opacity: 0.5 },
  fill: { flex: 1, gap: 2 },
  upper: { textTransform: "uppercase" },
  more: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", minHeight: 40, marginTop: 23 },
  foot: { marginTop: 12 },
  calendar: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", minHeight: 32, marginTop: 12 },
});
