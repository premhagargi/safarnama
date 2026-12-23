import { StyleSheet, View } from "react-native";
import type { OriginCity } from "@/data/types";
import { saveProfile } from "~/features/account/profile";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { cityStore, useCity } from "~/lib/prefs";
import { leaveText, offersFrom, splitName } from "~/lib/trips";
import { currentGuest } from "~/lib/session";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Notice } from "~/ui/States";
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
  const { data } = useCatalogue();
  const live = useLive();
  const here = useCity();
  if (!data) return <Notice title="No cities to show yet." text="They come with the trips. Go back and try again once you’re online." />;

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
  list: { paddingHorizontal: space.s },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 68, borderRadius: radius.field, paddingHorizontal: space.m, paddingVertical: space.m },
  on: { backgroundColor: color.sky },
  words: { flex: 1, gap: 2 },
});
