import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SIDE, paper } from "~/features/trip/look";
import { TripPage } from "~/features/trip/TripPage";
import { explain } from "~/lib/api";
import { cityOf } from "~/lib/prefs";
import { useCatalogue } from "~/lib/catalogue";
import { MorphScreen, useMorph } from "~/morph/target";
import { useFrame } from "~/theme/frame";
import { color, space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Ghost, Notice } from "~/ui/States";

export default function TripScreen() {
  const { slug, dep, from } = useLocalSearchParams<{ slug: string; dep?: string; from?: string }>();
  const catalogue = useCatalogue();
  const trip = catalogue.data?.trips.find((t) => t.slug === slug);
  return (
    <MorphScreen ground={color.paper}>
      {trip ? (
        <TripPage trip={trip} first={dep} from={cityOf(from)} />
      ) : catalogue.isPending ? (
        <TripGhost />
      ) : (
        <Missing title={catalogue.isError ? "We couldn’t open this trip." : "This trip isn’t running any more."} text={catalogue.isError ? explain(catalogue.error) : "It may have been renamed. The ones that are open are on Explore."} retry={catalogue.isError ? () => void catalogue.refetch() : undefined} />
      )}
    </MorphScreen>
  );
}

function Missing({ title, text, retry }: { title: string; text: string; retry?: () => void }) {
  const { close } = useMorph();
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: top + space.s }}>
      <View style={styles.back}>
        <RoundButton icon="arrowLeft" label="Back" onPress={close} />
      </View>
      <Notice title={title} text={text}>
        {retry ? <Button label="Try again" onPress={retry} /> : null}
        <Button label="See all trips" kind={retry ? "quiet" : "primary"} onPress={close} />
      </Notice>
    </View>
  );
}

/** Only seen when a link opens the app before its trips have loaded. */
function TripGhost() {
  const { hero } = useFrame();
  const { close } = useMorph();
  const { top } = useSafeAreaInsets();
  return (
    <View>
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading this trip">
      <Ghost style={[styles.deep, { height: hero, borderRadius: 0 }]} />
      <View style={styles.ghost}>
        <Ghost style={[styles.deep, { width: "44%", height: 14 }]} />
        <Ghost style={[styles.deep, { width: "82%", height: 32 }]} />
        <Ghost style={[styles.deep, { width: "100%", height: 80, marginTop: 8 }]} />
        <Ghost style={[styles.deep, { width: "92%", height: 18, marginTop: 8 }]} />
        <Ghost style={[styles.deep, { width: "48%", height: 18 }]} />
        <Ghost style={[styles.deep, { width: "100%", height: 124, borderRadius: 20, marginTop: 40 }]} />
      </View>
    </View>
      <View style={[styles.over, { top: top + space.s }]}>
        <RoundButton icon="arrowLeft" label="Back" onPress={close} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { paddingHorizontal: space.gutter },
  over: { position: "absolute", left: space.gutter },
  ghost: { padding: SIDE, gap: 8 },
  deep: { backgroundColor: paper.deep },
});
