import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBarRoom } from "~/features/bar/room";
import { goBack } from "~/lib/back";
import { ExploreGhost } from "~/features/explore/ExploreGhost";
import { Filters } from "~/features/explore/Filters";
import { LeadTrip } from "~/features/explore/LeadTrip";
import { TripRow } from "~/features/TripRow";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { usePull } from "~/lib/pull";
import { monthsFrom, offersFrom, type Filter } from "~/lib/trips";
import { between } from "~/morph/math";
import { useFrame } from "~/theme/frame";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { RoundButton } from "~/ui/Button";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Notice, Trouble } from "~/ui/States";
import { useParts } from "~/ui/later";
import { Txt } from "~/ui/Txt";

/** Trips by how many days of leave they cost from the guest's own city. The site's "from your city" page, with the leave worked out. */
export function ByLeave({ inBar = false }: { inBar?: boolean }) {
  const room = useBarRoom();
  const insets = useSafeAreaInsets();
  const { hero } = useFrame();
  const city = useCity();
  const catalogue = useCatalogue();
  const live = useLive();
  const client = useQueryClient();
  const [filter, setFilter] = useState<Filter>({ month: null, where: "all" });
  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));

  const trips = catalogue.data?.trips;
  const months = useMemo(() => (trips ? monthsFrom(trips, city, live) : []), [trips, city, live]);
  const offers = useMemo(() => (trips ? offersFrom(trips, city, live, filter) : []), [trips, city, live, filter]);
  const cityName = catalogue.data?.origins.find((o) => o.slug === city)?.name ?? "";
  const [lead, ...rest] = offers;

  // The big photo and a row or two first, then the rest behind them.
  const rows = 2 + useParts(Math.ceil(Math.max(rest.length - 2, 0) / 3), 0) * 3;

  const { pulling, refresh } = usePull(() => Promise.all([client.refetchQueries({ queryKey: ["catalogue"] }, { throwOnError: true }), client.refetchQueries({ queryKey: ["live"] }, { throwOnError: true })]));

  // The bar turns solid as the words on the photo reach it.
  const barTop = insets.top + 60;
  const turn = hero - barTop - 200;
  const solid = useAnimatedStyle(() => ({ opacity: between(scroll.get(), turn, turn + 36) }));
  const onPhoto = useAnimatedStyle(() => ({ opacity: 1 - between(scroll.get(), turn, turn + 36) }));

  if (!trips) {
    if (catalogue.isError)
      return (
        <Page title="Trips by days of leave" onBack={inBar ? undefined : goBack("/")}>
          <Trouble title="We couldn’t load the trips." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
        </Page>
      );
    return (
      <View style={styles.page}>
        <ExploreGhost />
        <View style={[styles.waiting, { top: insets.top + space.s }]}>{inBar ? <RoundButton icon="menu" label="Menu" onPress={() => router.push("/menu")} /> : <RoundButton icon="arrowLeft" label="Back" onPress={goBack("/")} />}</View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: inBar ? room : insets.bottom + space.xl }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={color.cream} colors={[color.action]} progressViewOffset={insets.top + 48} />}
      >
        {lead ? <LeadTrip key={lead.trip.slug} offer={lead} cityName={cityName} /> : <View style={{ height: barTop }} />}
        <Filters filter={filter} months={months} onChange={setFilter} />
        {lead ? (
          <>
            {rest.length > 0 ? (
              <Txt as="heading" accessibilityRole="header" style={styles.heading}>
                More, by days of leave
              </Txt>
            ) : null}
            {rest.slice(0, rows).map((o) => (
              <TripRow key={o.trip.slug} offer={o} list={inBar ? "bar-leave" : "leave"} />
            ))}
          </>
        ) : (
          <Notice title="Nothing leaves then." text={`No trip from ${cityName} fits what you picked. Try another month, or see them all.`}>
            <ClearFilters onPress={() => setFilter({ month: null, where: "all" })} />
          </Notice>
        )}
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={[styles.bar, { paddingTop: insets.top + space.s }]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.solid, lead ? solid : null]} />
        <Press onPress={inBar ? () => router.push("/menu") : goBack("/")} give={0.92} hitSlop={4} accessibilityLabel={inBar ? "Menu" : "Back"} style={styles.search}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.cityOnPhoto, lead ? onPhoto : styles.gone]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.cityOnPage, lead ? solid : null]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.middle, lead ? onPhoto : styles.gone]}>
            <Icon name={inBar ? "menu" : "arrowLeft"} size={20} color={color.cream} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.middle, lead ? solid : null]}>
            <Icon name={inBar ? "menu" : "arrowLeft"} size={20} color={color.ink} />
          </Animated.View>
        </Press>
        <View style={styles.right}>
        <Press onPress={() => router.push("/search")} give={0.92} hitSlop={4} accessibilityLabel="Search trips" style={styles.search}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.cityOnPhoto, lead ? onPhoto : styles.gone]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.cityOnPage, lead ? solid : null]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.middle, lead ? onPhoto : styles.gone]}>
            <Icon name="search" size={20} color={color.cream} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.middle, lead ? solid : null]}>
            <Icon name="search" size={20} color={color.ink} />
          </Animated.View>
        </Press>
        <Press onPress={() => router.push("/city")} accessibilityLabel={`Leaving from ${cityName}. Change city`} style={styles.city}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.cityOnPhoto, lead ? onPhoto : styles.gone]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.cityOnPage, lead ? solid : null]} />
          <Animated.View style={[styles.cityWords, lead ? onPhoto : styles.gone]}>
            <CityWords name={cityName} ink={color.cream} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.cityWords, lead ? solid : null]}>
            <CityWords name={cityName} ink={color.ink} />
          </Animated.View>
        </Press>
        </View>
      </View>
    </View>
  );
}

function CityWords({ name, ink }: { name: string; ink: string }) {
  return (
    <>
      <Icon name="pin" size={18} color={ink} />
      <Txt as="label" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ color: ink }}>
        {name}
      </Txt>
      <Icon name="chevronDown" size={16} color={ink} />
    </>
  );
}

function ClearFilters({ onPress }: { onPress: () => void }) {
  return (
    <Press onPress={onPress} style={styles.clear}>
      <Txt as="strong">Show every trip</Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  waiting: { position: "absolute", left: space.gutter },
  page: { flex: 1, backgroundColor: color.surface },
  bar: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.gutter, paddingBottom: space.s },
  solid: { backgroundColor: color.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  gone: { opacity: 0 },
  right: { flexDirection: "row", gap: space.s },
  search: { width: 44, height: 44, borderRadius: 22, overflow: "hidden" },
  middle: { alignItems: "center", justifyContent: "center" },
  city: { height: 44, borderRadius: radius.pill, overflow: "hidden" },
  cityOnPhoto: { backgroundColor: color.onPhoto },
  cityOnPage: { backgroundColor: color.sunk },
  cityWords: { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: space.m },
  heading: { paddingHorizontal: space.gutter, paddingTop: space.l, paddingBottom: space.s },
  clear: { minHeight: TAP, borderRadius: radius.pill, backgroundColor: color.sunk, paddingHorizontal: space.xl, alignItems: "center", justifyContent: "center" },
});
