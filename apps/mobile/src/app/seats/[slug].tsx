import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { dateSpan } from "@/lib/leave";
import { draftStore, setCount, change, startDraft } from "~/features/book/draft";
import { total } from "~/features/book/rules";
import { withGuest } from "~/features/signin/ask";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { rupees } from "~/lib/money";
import { cityOf, useCity } from "~/lib/prefs";
import { openDates, splitName, type CatalogueTrip, type OpenDate, type OriginCity } from "~/lib/trips";
import { space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Choice } from "~/ui/Choice";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { Stepper } from "~/ui/Stepper";
import { Txt } from "~/ui/Txt";

/** The site takes up to 20 on one booking. */
const MOST = 20;

export default function SeatsScreen() {
  const { slug, dep, from, change: changing } = useLocalSearchParams<{ slug: string; dep?: string; from?: string; change?: string }>();
  const catalogue = useCatalogue();
  const { data } = catalogue;
  const live = useLive();
  const mine = useCity();
  const city = cityOf(from) ?? mine;
  const trip = data?.trips.find((t) => t.slug === slug);
  const date = trip ? openDates(trip, city, live).find((d) => d.departure.id === dep && !d.full) : undefined;
  return (
    <Sheet title={trip ? `${splitName(trip.name).place}, ${date ? dateSpan(date.departure.start, date.departure.end, false) : "sold out"}` : "Seats"}>
      {!data ? (
        catalogue.isError ? (
          <Trouble title="We couldn’t load the seats." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
        ) : (
          <View style={styles.body} accessible accessibilityRole="progressbar" accessibilityLabel="Loading the seats">
            <Ghost style={{ height: 56, borderRadius: 16 }} />
            <Ghost style={{ height: 72, borderRadius: 16 }} />
            <Ghost style={{ height: 72, borderRadius: 16 }} />
          </View>
        )
      ) :
       trip && date ? <Seats trip={trip} date={date} from={city} changing={changing === "1"} /> : <Gone />}
    </Sheet>
  );
}

function Gone() {
  const { close } = useSheet();
  return (
    <Notice title="These seats just went." text="Pick another date on the trip page. They change as people book.">
      <Button label="Pick another date" onPress={() => close()} />
    </Notice>
  );
}

function Seats({ trip, date, from, changing }: { trip: CatalogueTrip; date: OpenDate; from: OriginCity; changing: boolean }) {
  const { close } = useSheet();
  const draft = draftStore.useValue();
  const most = Math.min(MOST, date.seats);
  const count = Math.min(draft.count, most);
  const room = draft.trip === trip.slug ? draft.room : "twin";
  const extra = date.row.singleSupplement;
  const sum = total({ price: date.price, count, room, extra });

  const go = () => {
    if (count !== draft.count) setCount(count);
    startDraft(trip.slug, date.departure.id);
    change({ room });
    if (changing) return close();
    close(() => withGuest("book", () => router.push({ pathname: "/checkout/[slug]", params: { slug: trip.slug, dep: date.departure.id, from } })));
  };

  return (
    <View style={styles.body}>
      <View style={styles.people}>
        <View style={styles.fill}>
          <Txt as="strong">People</Txt>
          <Txt as="small" tone="muted">
            {date.seats <= 5 ? `${date.seats} ${date.seats === 1 ? "seat" : "seats"} left` : "You included"}
          </Txt>
        </View>
        <Stepper value={count} max={most} onChange={setCount} label="People" />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Rooms" style={styles.rooms}>
        <Choice on={room === "twin"} onPick={() => pickRoom("twin")} title="Twin share" detail="Two to a room, in every stay" right="Included" />
        <Choice on={room === "single"} onPick={() => pickRoom("single")} title="A room each" detail="Your own room in every stay" right={extra > 0 ? `+${rupees(extra)} each` : "No extra"} />
      </View>
      <View style={styles.foot}>
        <View style={styles.fill} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${rupees(sum.total)} for ${count}, taxes included`}>
          <Txt as="title">{rupees(sum.total)}</Txt>
          <Txt as="small" tone="muted">
            for {count === 1 ? "one" : count}, taxes included
          </Txt>
        </View>
        <Button label={changing ? "Done" : "Continue"} onPress={go} style={styles.go} />
      </View>
    </View>
  );

  function pickRoom(next: "twin" | "single") {
    startDraft(trip.slug, date.departure.id);
    change({ room: next });
  }
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, gap: space.l },
  people: { flexDirection: "row", alignItems: "center", gap: space.m },
  rooms: { marginHorizontal: -space.m },
  foot: { flexDirection: "row", alignItems: "center", gap: space.m, marginTop: space.s },
  fill: { flex: 1 },
  go: { minWidth: 160 },
});
