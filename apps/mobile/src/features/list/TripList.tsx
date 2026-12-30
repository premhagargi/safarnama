import { router } from "expo-router";
import { useDeferredValue, useMemo } from "react";
import { StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { useFrame } from "~/theme/frame";
import { color, radius, space, type } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { useParts } from "~/ui/later";
import { growth, Txt } from "~/ui/Txt";
import { matches } from "../search/find";
import { Frame } from "../site/kit";
import { PageHead, SitePage } from "../site/SitePage";
import { TripCard } from "../TripCard";
import { listed, PLAIN, type ListFilter } from "./filter";
import { FilterBar } from "./FilterBar";
import { filterStore } from "./store";

const HEAD = {
  tour: { title: "Tours", lead: "Go together,", rest: "\non fixed dates.", intro: "Hosted small groups with a set route, travel from your city and one host the whole way." },
  vacation: { title: "Vacations", lead: "Stay in one place,", rest: "\nat your own pace.", intro: "One great base, just your group. You make your own way there and set your own days." },
} as const;

/** Every tour, or every vacation, with the site's search, filters and order. */
export function TripList({ kind, inBar = false }: { kind: "tour" | "vacation"; inBar?: boolean }) {
  const store = filterStore(kind);
  const f = store.useValue();
  const { width } = useWindowDimensions();
  const { ratio } = useFrame();
  const catalogue = useCatalogue();
  const live = useLive();
  const mine = useCity();
  const words = HEAD[kind];
  const wide = Math.min(width - space.gutter * 2, 420);
  // The letters show at once and the list follows, so typing never waits for the cards. The offers stay the
  // same ones while only the words change, so a card that is still there isn't drawn again.
  const q = useDeferredValue(f.q);
  const kept = store.usePart((now) => JSON.stringify({ ...now, q: "" }));
  const everything = catalogue.data?.trips;
  const offers = useMemo(() => (everything ? listed(everything, kind, JSON.parse(kept) as ListFilter, mine, live) : []), [everything, kind, kept, mine, live]);
  const trips = useMemo(() => offers.filter((o) => matches(o.trip, q)), [offers, q]);
  // Two cards fill the screen. The rest are built behind them, two at a time.
  const parts = useParts(Math.ceil(trips.length / 2));
  const clear = () => store.set((now) => ({ ...PLAIN, sort: now.sort }));

  return (
    <SitePage title={words.title} inBar={inBar} hero={<PageHead lead={words.lead} rest={words.rest} intro={words.intro} />}>
      <View style={styles.search}>
        <Icon name="search" size={20} color={color.action} />
        <TextInput
          value={f.q}
          onChangeText={(q) => store.set((now) => ({ ...now, q }))}
          placeholder="A place, or what you’re after"
          placeholderTextColor={color.inkMuted}
          accessibilityLabel={`Search ${words.title.toLowerCase()}`}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          maxLength={60}
          maxFontSizeMultiplier={growth("body")}
          selectionColor={color.action}
          cursorColor={color.action}
          style={styles.input}
        />
        {f.q ? (
          <Press onPress={() => store.set((now) => ({ ...now, q: "" }))} accessibilityLabel="Clear" hitSlop={10} style={styles.clear}>
            <Icon name="close" size={18} color={color.inkMuted} />
          </Press>
        ) : null}
      </View>
      <FilterBar kind={kind} />
      {catalogue.data ? (
        trips.length > 0 ? (
          <View style={styles.list}>
            <Txt as="label" tone="muted" accessibilityLiveRegion="polite">
              {trips.length} {trips.length === 1 ? "trip" : "trips"}
            </Txt>
            {trips.slice(0, parts * 2).map((o, i) => (
              <Animated.View key={o.trip.slug} entering={i < 2 ? FadeInDown.duration(300).delay(i * 45) : undefined} layout={LinearTransition.duration(260)}>
                <TripCard offer={o} live={live} list={inBar ? `bar-${kind}` : kind} width={wide} />
              </Animated.View>
            ))}
          </View>
        ) : (
          <Notice title="Nothing matches, yet." text="New dates open regularly. Take a filter off, or ask us." style={styles.none}>
            <Button label="Clear filters" onPress={clear} />
            <Button label="Ask us" kind="quiet" onPress={() => router.push("/enquire")} />
          </Notice>
        )
      ) : catalogue.isError ? (
        <Trouble title="We couldn’t load the trips." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
      ) : (
        <View style={styles.list} accessible accessibilityRole="progressbar" accessibilityLabel="Loading trips">
          <Ghost style={{ height: 20, width: 70 }} />
          <Frame style={{ width: wide }}>
            <Ghost style={{ height: (wide - 14) / ratio, borderRadius: 20 }} />
            <View style={{ height: 118 }} />
          </Frame>
        </View>
      )}
    </SitePage>
  );
}

const styles = StyleSheet.create({
  search: { height: 48, marginHorizontal: space.gutter, marginBottom: space.m, flexDirection: "row", alignItems: "center", gap: space.m, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.surface, borderWidth: 1, borderColor: color.paperLine },
  input: { ...type.body, lineHeight: undefined, flex: 1, height: 46, color: color.ink, outlineStyle: "none" as never },
  clear: { width: 32, height: 44, alignItems: "center", justifyContent: "center" },
  list: { padding: space.gutter, gap: space.gutter },
  none: { marginTop: space.l },
});
