import { StyleSheet, View } from "react-native";
import type { OriginCity } from "@/data/types";
import { saveProfile } from "~/features/account/profile";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { cityStore, useCity } from "~/lib/prefs";
import { leaveText, offersFrom, splitName } from "~/lib/trips";
import { currentGuest } from "~/lib/session";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Ghost, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function CityScreen() {
  return (
    <Sheet title="Where do you leave from?">
      <Cities />
    </Sheet>
  );
}

/** Each city says what it changes: how many trips, and the shortest one. */
function Cities() {
  const { close } = useSheet();
  const catalogue = useCatalogue();
  const { data } = catalogue;
  const live = useLive();
  const here = useCity();
  if (!data)
    return catalogue.isError ? (
      <Trouble title="We couldn’t load the cities." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
    ) : (
      <View style={styles.wait} accessible accessibilityRole="progressbar" accessibilityLabel="Loading the cities">
        {[0, 1, 2, 3, 4].map((n) => (
          <Ghost key={n} style={{ height: 50, borderRadius: 14 }} />
        ))}
      </View>
    );

  const pick = (city: OriginCity) => {
    haptic.tick();
    cityStore.set(city);
    // Kept on the account too, so the site and another phone know. If it doesn't get there, this phone still does.
    if (currentGuest()) void saveProfile({ originCity: city }).catch(() => {});
    close();
  };
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {data.origins.map(({ slug, name }) => {
        const offers = offersFrom(data.trips, slug, live);
        const first = offers[0];
        const on = slug === here;
        const line = first ? `${offers.length} trips. Shortest: ${splitName(first.trip.name).place}, ${leaveText(first.leave).toLowerCase()}` : "Nothing open right now";
        return (
          <Press key={slug} give={0.985} onPress={() => pick(slug)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${name}. ${line}`} style={[styles.row, on && styles.on]}>
            <View style={styles.words}>
              <Txt as="row">{name}</Txt>
              <Txt as="small" tone={on ? "soft" : "muted"}>
                {line}
              </Txt>
            </View>
            {on ? <Icon name="check" size={22} color={color.ink} /> : null}
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wait: { paddingHorizontal: space.gutter, gap: space.l },
  list: { paddingHorizontal: space.s },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 68, borderRadius: radius.field, paddingHorizontal: space.m, paddingVertical: space.m },
  on: { backgroundColor: color.sky },
  words: { flex: 1, gap: 2 },
});
