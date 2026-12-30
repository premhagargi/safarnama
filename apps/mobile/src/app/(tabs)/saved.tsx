import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBarRoom } from "~/features/bar/room";
import { THUMB, TripRow } from "~/features/TripRow";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { usePull } from "~/lib/pull";
import { noteStore, savedStore } from "~/lib/saved";
import { nextOffer, splitName } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { useParts } from "~/ui/later";
import { Txt } from "~/ui/Txt";

export default function Saved() {
  const { top } = useSafeAreaInsets();
  const room = useBarRoom();
  const saved = savedStore.useValue();
  const catalogue = useCatalogue();
  const live = useLive();
  const city = useCity();
  const client = useQueryClient();
  const { pulling, refresh } = usePull(() => Promise.all([client.refetchQueries({ queryKey: ["catalogue"] }, { throwOnError: true }), client.refetchQueries({ queryKey: ["live"] }, { throwOnError: true })]));
  const notes = noteStore.useValue();
  const trips = catalogue.data?.trips ?? [];
  // In the order they were saved, newest first.
  const kept = saved.flatMap((slug) => {
    const trip = trips.find((t) => t.slug === slug);
    const offer = trip ? nextOffer(trip, city, live) : null;
    return offer ? [offer] : [];
  });
  // A screenful first, then the rest behind it, so the tab opens on the tap.
  const parts = useParts(Math.ceil(kept.length / 3), 0);
  const closed = catalogue.data ? trips.filter((t) => saved.includes(t.slug) && !kept.some((o) => o.trip.slug === t.slug)) : [];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={{ paddingTop: top + space.l, paddingBottom: room }}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} enabled={saved.length > 0} colors={[color.action]} progressViewOffset={top} />}
    >
      <StatusBar style="dark" />
      <Txt as="display" accessibilityRole="header" style={styles.title}>
        Saved
      </Txt>
      {saved.length === 0 ? (
        <Notice title="Nothing saved yet." text="Tap the ribbon on a trip and it waits for you here, even with no signal.">
          <Button label="Find a trip" onPress={() => router.navigate("/")} />
        </Notice>
      ) : catalogue.data ? (
        kept.slice(0, 4 + parts * 3).map((o) => (
          <Animated.View key={o.trip.slug} layout={LinearTransition.duration(240)} exiting={FadeOut.duration(160)}>
            <TripRow offer={o} list="saved" />
            <Press onPress={() => router.push({ pathname: "/note/[slug]", params: { slug: o.trip.slug } })} accessibilityLabel={notes[o.trip.slug] ? `Your note: ${notes[o.trip.slug]}. Change it` : `Add a note on ${splitName(o.trip.name).place}`} style={[styles.note, notes[o.trip.slug] ? styles.written : null]}>
              <Icon name="edit" size={14} color={color.inkMuted} />
              <Txt as="small" tone={notes[o.trip.slug] ? "soft" : "muted"} style={styles.fill}>
                {notes[o.trip.slug] ?? "Add a note to yourself"}
              </Txt>
            </Press>
          </Animated.View>
        ))
      ) : catalogue.isError ? (
        <Trouble title="We couldn’t load your saved trips." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
      ) : (
        <View style={styles.wait}>
          {saved.map((s) => (
            <Ghost key={s} style={{ height: 104, borderRadius: 16 }} />
          ))}
        </View>
      )}
      {closed.length > 0 ? (
        <Txt as="small" tone="muted" style={styles.closed}>
          No open dates right now for {closed.map((t) => splitName(t.name).place).join(", ")}. They stay saved, and come back here when a date opens.
        </Txt>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  title: { paddingHorizontal: space.gutter, marginBottom: space.m },
  wait: { paddingHorizontal: space.gutter, gap: space.l },
  // Starts where the words of the row above start, so it reads as part of that trip.
  note: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, marginLeft: space.gutter + THUMB + space.l, marginRight: space.gutter, marginTop: -space.s, marginBottom: space.s },
  written: { paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: radius.field, backgroundColor: color.sunk, marginTop: 0 },
  fill: { flex: 1 },
  closed: { paddingHorizontal: space.gutter, marginTop: space.m },
});
