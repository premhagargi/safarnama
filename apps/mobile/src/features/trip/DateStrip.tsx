import { ScrollView, StyleSheet, View } from "react-native";
import { dateSpan } from "@/lib/leave";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { clock } from "~/lib/plan";
import { useCity } from "~/lib/prefs";
import { isAbroad, leaveText, type CatalogueTrip, type OpenDate } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

/** Every date still open, each with what it costs in leave and rupees. The page follows the one that's picked. */
export function DateStrip({ dates, picked, onPick, trip }: { dates: OpenDate[]; picked: OpenDate | undefined; onPick: (d: OpenDate) => void; trip: CatalogueTrip }) {
  const { data } = useCatalogue();
  const city = useCity();
  const cityName = data?.origins.find((o) => o.slug === city)?.name ?? "";
  if (dates.length === 0)
    return (
      <View style={styles.none}>
        <Txt as="heading">No open dates from {cityName}</Txt>
        <Txt tone="muted">Pick another city on Explore, or call us and we’ll tell you when the next ones open.</Txt>
      </View>
    );
  return (
    <View style={styles.wrap}>
      <Txt as="heading" accessibilityRole="header" style={styles.pad}>
        {dates.length === 1 ? `One date from ${cityName}` : "Pick your dates"}
      </Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {dates.map((d) => {
          const on = d.departure.id === picked?.departure.id;
          const span = dateSpan(d.departure.start, d.departure.end, false);
          const seats = d.full ? "Sold out" : d.seats <= 5 ? `${d.seats} ${d.seats === 1 ? "seat" : "seats"} left` : leaveText(d.leave);
          return (
            <Press
              key={d.departure.id}
              disabled={d.full}
              onPress={() => {
                if (!on) haptic.tick();
                onPick(d);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: d.full }}
              accessibilityLabel={`${dateSpan(d.departure.start, d.departure.end)}. ${leaveText(d.leave)}. ${rupees(d.price)}. ${d.full ? "Sold out" : `${d.seats} seats left`}`}
              style={[styles.card, on && styles.on, d.full && styles.full]}
            >
              <Txt as="strong" tone={on ? "cream" : "ink"}>
                {span}
              </Txt>
              <Txt as="small" tone={on ? "creamDim" : "muted"}>
                {seats}
              </Txt>
              <Txt as="smallStrong" tone={on ? "cream" : "ink"}>
                {rupees(d.price)}
              </Txt>
            </Press>
          );
        })}
      </ScrollView>
      {picked?.setOff && !isAbroad(trip) ? (
        <Txt as="small" tone="muted" style={styles.pad}>
          You set off from {cityName} on {day(picked.setOff.date)}, {clock(picked.setOff.time)}.
        </Txt>
      ) : null}
    </View>
  );
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function day(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`;
}

const styles = StyleSheet.create({
  wrap: { marginTop: space.xl, gap: space.m },
  none: { marginTop: space.xl, paddingHorizontal: space.gutter, gap: space.xs },
  pad: { paddingHorizontal: space.gutter },
  strip: { paddingHorizontal: space.gutter, gap: space.s },
  card: { minWidth: 124, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.field, backgroundColor: color.sunk, gap: 2 },
  on: { backgroundColor: color.ink },
  full: { opacity: 0.5 },
});
