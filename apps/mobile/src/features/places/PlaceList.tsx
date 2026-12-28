import { StyleSheet, View, useWindowDimensions } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import { explain } from "~/lib/api";
import { useCatalogue } from "~/lib/catalogue";
import { color, space } from "~/theme/tokens";
import { Ghost, Trouble } from "~/ui/States";
import { Frame } from "../site/kit";
import { Rise } from "../site/scroll";
import { PageHead, SitePage } from "../site/SitePage";
import { PLACE_SHAPE, PlaceCard } from "./PlaceCard";

export function PlaceList({ inBar = false }: { inBar?: boolean }) {
  const { width } = useWindowDimensions();
  const catalogue = useCatalogue();
  const wide = Math.min(width - space.gutter * 2, 460);
  const trips = catalogue.data?.trips;
  const places = DESTINATIONS.map((place) => ({ place, trips: (trips ?? []).filter((t) => t.destination === place.slug) }))
    .filter((p) => p.trips.length > 0)
    .sort((a, b) => a.place.number.localeCompare(b.place.number));
  return (
    <SitePage title="Destinations" inBar={inBar} hero={<PageHead kicker="Destinations" lead="Every place," rest="numbered." intro="Each destination has a number. It goes on the card you bring home. Here is where we go, and what leaves for each." />}>
      {trips ? (
        places.map((p, i) => (
          <Rise key={p.place.slug} style={[styles.item, i > 0 && styles.rule]}>
            <PlaceCard place={p.place} trips={p.trips} list={inBar ? "bar" : "list"} width={wide} />
          </Rise>
        ))
      ) : catalogue.isError ? (
        <Trouble title="We couldn’t load the places." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
      ) : (
        <View style={styles.item} accessible accessibilityRole="progressbar" accessibilityLabel="Loading the places">
          <Frame style={{ width: wide }}>
            <Ghost style={{ height: (wide - 14) / PLACE_SHAPE, borderRadius: 20 }} />
          </Frame>
          <Ghost style={{ width: 90, height: 36, marginTop: space.l }} />
        </View>
      )}
    </SitePage>
  );
}

const styles = StyleSheet.create({
  item: { paddingHorizontal: space.gutter, paddingVertical: space.xl },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.paperLine },
});
