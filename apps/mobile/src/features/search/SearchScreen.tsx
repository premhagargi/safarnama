import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useDeferredValue, useMemo, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Platform, StyleSheet, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { find } from "~/features/search/find";
import { recentStore, remember } from "~/features/search/recent";
import { TripRow } from "~/features/TripRow";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { filterCount, listed, PLAIN } from "~/features/list/filter";
import { FilterBar } from "~/features/list/FilterBar";
import { filterStore } from "~/features/list/store";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { useBarRoom } from "~/features/bar/room";
import { openCities, openDates, splitName, upcoming, type CatalogueTrip } from "~/lib/trips";
import { color, radius, space, TAP, type } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { useParts } from "~/ui/later";
import { growth, Txt } from "~/ui/Txt";

/** Everything we run, found by typing, by filter, or both. */
export function SearchScreen({ inBar = false }: { inBar?: boolean }) {
  const room = useBarRoom();
  const filter = filterStore("all").useValue();
  const { top, bottom } = useSafeAreaInsets();
  const catalogue = useCatalogue();
  const live = useLive();
  const city = useCity();
  const recent = recentStore.useValue();
  const [text, setText] = useState("");
  const asked = useDeferredValue(text);
  const field = useRef<ComponentRef<typeof TextInput>>(null);

  const trips = catalogue.data?.trips;
  const offers = useMemo(() => (trips ? listed(trips, "all", filter, city, live) : []), [trips, filter, city, live]);
  const typed = text.trim().length > 0;
  const found = useMemo(() => {
    if (!asked.trim()) return offers;
    const dates = (t: CatalogueTrip) => openCities(t, city, live).flatMap((c) => openDates(t, c, live).filter((d) => !d.full).map((d) => d.departure.start));
    return find(offers, asked, dates);
  }, [offers, asked, city, live]);
  // A screenful first, then the rest behind it.
  const rows = 6 + useParts(Math.ceil(Math.max(found.length - 6, 0) / 3), 0) * 3;
  const places = useMemo(() => (trips ? [...new Set(upcoming(trips, city, live).map((o) => splitName(o.trip.name).place))] : []), [trips, city, live]);
  const narrowed = typed || filterCount(filter) > 0;
  const pick = (next: string) => {
    setText(next);
    remember(next);
    Keyboard.dismiss();
  };

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <View style={[styles.bar, { paddingTop: top + space.s }]}>
        {inBar ? <RoundButton icon="menu" label="Menu" onPress={() => router.push("/menu")} /> : <RoundButton icon="arrowLeft" label="Back" onPress={goBack("/")} />}
        <View style={styles.field}>
          <Icon name="search" size={20} color={color.inkMuted} />
          <TextInput
            ref={field}
            autoFocus={Platform.OS !== "web" && !inBar}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => remember(text)}
            placeholder="A place, a month, desert, beach"
            placeholderTextColor={color.inkMuted}
            accessibilityLabel="Search trips"
            returnKeyType="search"
            enterKeyHint="search"
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={60}
            maxFontSizeMultiplier={growth("body")}
            selectionColor={color.action}
            cursorColor={color.action}
            style={styles.input}
          />
          {typed ? (
            <Press
              onPress={() => {
                setText("");
                field.current?.focus();
              }}
              accessibilityLabel="Clear"
              hitSlop={8}
              style={styles.clear}
            >
              <Icon name="close" size={18} color={color.inkMuted} />
            </Press>
          ) : null}
        </View>
      </View>
      <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: inBar ? room : bottom + space.xl }}>
        <FilterBar kind="all" />
        {!trips ? (
          catalogue.isError ? (
            <Trouble title="We couldn’t load the trips." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
          ) : (
            <View style={styles.wait} accessible accessibilityRole="progressbar" accessibilityLabel="Loading trips">
              <Ghost style={{ height: 104, borderRadius: radius.photo }} />
              <Ghost style={{ height: 104, borderRadius: radius.photo }} />
            </View>
          )
        ) : !narrowed ? (
          <>
            {recent.length > 0 ? (
              <View style={styles.part}>
                <View style={styles.head}>
                  <Txt as="heading" accessibilityRole="header">
                    You looked for
                  </Txt>
                  <Press onPress={() => recentStore.set([])} accessibilityLabel="Clear what you looked for" style={styles.forget}>
                    <Txt as="label" tone="muted">
                      Clear
                    </Txt>
                  </Press>
                </View>
                {recent.map((r) => (
                  <Press key={r} onPress={() => pick(r)} give={0.985} style={styles.recent}>
                    <Icon name="clock" size={20} color={color.inkMuted} />
                    <Txt style={styles.fill} numberOfLines={1}>
                      {r}
                    </Txt>
                  </Press>
                ))}
              </View>
            ) : null}
            <View style={styles.part}>
              <Txt as="heading" accessibilityRole="header">
                Places we go
              </Txt>
              <Places places={places} onPick={pick} />
            </View>
            <View style={styles.list}>
              <Txt as="heading" accessibilityRole="header" style={styles.all}>
                Leaving next
              </Txt>
              {found.slice(0, rows).map((o) => (
                <TripRow key={o.trip.slug} offer={o} list={inBar ? "bar-search" : "search"} />
              ))}
            </View>
          </>
        ) : found.length > 0 ? (
          <View accessibilityLabel={`${found.length} ${found.length === 1 ? "trip" : "trips"}`} style={styles.list} onTouchStart={() => remember(text)}>
            {found.slice(0, rows).map((o) => (
              <TripRow key={o.trip.slug} offer={o} list={inBar ? "bar-search" : "search"} />
            ))}
          </View>
        ) : (
          <>
            <Notice title={typed ? `Nothing for “${text.trim()}”.` : "Nothing matches, yet."} text={filterCount(filter) > 0 ? "Take a filter off, or try one of these:" : "We don’t go there yet, or it has no open dates. These do:"}>
              {filterCount(filter) > 0 ? <Button label="Clear filters" onPress={() => filterStore("all").set((f) => ({ ...PLAIN, sort: f.sort }))} /> : null}
            </Notice>
            <View style={styles.instead}>
              <Places places={places} onPick={pick} />
            </View>
          </>
        )}
      </KeyboardAwareScrollView>
    </View>
  );
}

function Places({ places, onPick }: { places: string[]; onPick: (p: string) => void }) {
  return (
    <View style={styles.places}>
      {places.map((p) => (
        <Press key={p} onPress={() => onPick(p)} accessibilityLabel={`Search ${p}`} style={styles.place}>
          <Txt as="label">{p}</Txt>
        </Press>
      ))}
    </View>
  );
}


const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  bar: { flexDirection: "row", alignItems: "center", gap: space.m, paddingHorizontal: space.gutter, paddingBottom: space.m },
  field: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.s, minHeight: TAP, paddingLeft: space.l, paddingRight: space.s, borderRadius: radius.pill, backgroundColor: color.sunk },
  input: { ...type.body, lineHeight: undefined, flex: 1, minHeight: TAP, paddingVertical: 0, color: color.ink, outlineStyle: "none" as never },
  clear: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  wait: { padding: space.gutter, gap: space.l },
  part: { paddingHorizontal: space.gutter, paddingTop: space.l, gap: space.m },
  instead: { paddingHorizontal: space.gutter },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  forget: { minHeight: 44, justifyContent: "center" },
  recent: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: TAP, marginTop: -space.m },
  fill: { flex: 1 },
  list: { paddingTop: space.gutter },
  all: { paddingHorizontal: space.gutter, paddingBottom: space.s },
  places: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  place: { minHeight: 44, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.sunk, justifyContent: "center" },
});
