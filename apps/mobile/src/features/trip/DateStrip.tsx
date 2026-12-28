import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { dateSpan } from "@/lib/leave";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { clock } from "~/lib/plan";
import { isAbroad, isOwnWay, leaveText, type CatalogueTrip, type OpenDate, type OriginCity } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { askStore } from "~/ui/Select";
import { Txt } from "~/ui/Txt";

/** Every date still open, each with what it costs in leave and rupees. The page follows the one that's picked. */
export function DateStrip({ dates, picked, onPick, trip, city, cities, onCity }: { dates: OpenDate[]; picked: OpenDate | undefined; onPick: (d: OpenDate) => void; trip: CatalogueTrip; city: OriginCity; cities: OriginCity[]; onCity: (c: OriginCity) => void }) {
  const { data } = useCatalogue();
  const nameOf = (c: OriginCity) => data?.origins.find((o) => o.slug === c)?.name ?? "";
  const cityName = nameOf(city);
  const ownWay = isOwnWay(trip);
  if (dates.length === 0)
    return (
      <View style={styles.none}>
        <Txt as="heading">{ownWay ? "No open dates right now" : `No open dates from ${cityName}`}</Txt>
        <Txt tone="muted">Call us and we’ll tell you when the next ones open.</Txt>
      </View>
    );
  return (
    <View style={styles.wrap}>
      <Txt as="heading" accessibilityRole="header" style={styles.pad}>
        {dates.length === 1 ? "One date open" : "Pick your dates"}
      </Txt>
      {ownWay ? null : (
        <View style={styles.from}>
          <Txt as="small" tone="muted">
            Leaving from
          </Txt>
          {/* One city is a fact. More than one is a choice. */}
          {cities.length > 1 ? (
            <Press
              onPress={() => {
                askStore.set({ title: "Leaving from", value: city, options: cities.map((c) => ({ value: c, label: nameOf(c) })), pick: (c) => onCity(c as OriginCity) });
                router.push("/choose");
              }}
              hitSlop={8}
              accessibilityLabel={`Leaving from ${cityName}. Change the city`}
              style={styles.city}
            >
              <Txt as="smallStrong">{cityName}</Txt>
              <Icon name="chevronDown" size={16} />
            </Press>
          ) : (
            <Txt as="smallStrong">{cityName}</Txt>
          )}
        </View>
      )}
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
  from: { flexDirection: "row", alignItems: "center", gap: space.s, paddingHorizontal: space.gutter, marginTop: -space.s },
  city: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: color.sunk },
  none: { marginTop: space.xl, paddingHorizontal: space.gutter, gap: space.xs },
  pad: { paddingHorizontal: space.gutter },
  strip: { paddingHorizontal: space.gutter, gap: space.s },
  card: { minWidth: 124, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.field, backgroundColor: color.sunk, gap: 2 },
  on: { backgroundColor: color.ink },
  full: { opacity: 0.5 },
});
