import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TripRow } from "~/features/TripRow";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { usePull } from "~/lib/pull";
import { savedStore } from "~/lib/saved";
import { offersFrom } from "~/lib/trips";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function Saved() {
  const { top } = useSafeAreaInsets();
  const saved = savedStore.useValue();
  const catalogue = useCatalogue();
  const live = useLive();
  const city = useCity();
  const client = useQueryClient();
  const { pulling, refresh } = usePull(() => Promise.all([client.refetchQueries({ queryKey: ["catalogue"] }, { throwOnError: true }), client.refetchQueries({ queryKey: ["live"] }, { throwOnError: true })]));
  const offers = catalogue.data ? offersFrom(catalogue.data.trips, city, live) : [];
  // In the order they were saved, newest first.
  const kept = saved.flatMap((slug) => offers.filter((o) => o.trip.slug === slug));
  const closed = catalogue.data ? saved.length - kept.length : 0;

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={{ paddingTop: top + space.l, paddingBottom: space.xxl }}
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
        kept.map((o) => <TripRow key={o.trip.slug} offer={o} list="saved" />)
      ) : catalogue.isError ? (
        <Trouble title="We couldn’t load your saved trips." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
      ) : (
        <View style={styles.wait}>
          {saved.map((s) => (
            <Ghost key={s} style={{ height: 104, borderRadius: 16 }} />
          ))}
        </View>
      )}
      {closed > 0 ? (
        <Txt as="small" tone="muted" style={styles.note}>
          {closed === 1 ? "One saved trip has" : `${closed} saved trips have`} no open dates from your city right now.
        </Txt>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  title: { paddingHorizontal: space.gutter, marginBottom: space.m },
  wait: { paddingHorizontal: space.gutter, gap: space.l },
  note: { paddingHorizontal: space.gutter, marginTop: space.m },
});
