import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Checkout } from "~/features/book/Checkout";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { cityOf, useCity } from "~/lib/prefs";
import { useGuest } from "~/lib/session";
import { openDates } from "~/lib/trips";
import { color, space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Ghost, Notice, Trouble } from "~/ui/States";

export default function CheckoutScreen() {
  const { slug, dep, from } = useLocalSearchParams<{ slug: string; dep: string; from?: string }>();
  const { top } = useSafeAreaInsets();
  const catalogue = useCatalogue();
  const live = useLive();
  const mine = useCity();
  const city = cityOf(from) ?? mine;
  const guest = useGuest();
  const trip = catalogue.data?.trips.find((t) => t.slug === slug);
  const date = trip ? openDates(trip, city, live).find((d) => d.departure.id === dep) : undefined;
  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/trip/[slug]", params: { slug } }));


  if (trip && date && guest) return <Checkout trip={trip} date={date} guest={guest} city={city} onBack={back} />;
  return (
    <View style={[styles.page, { paddingTop: top + space.s }]}>
      <StatusBar style="dark" />
      <View style={styles.back}>
        <RoundButton icon="arrowLeft" label="Back" onPress={back} />
      </View>
      {guest === null ? (
        <Notice title="Sign in to book." text="Your booking, documents and refunds stay together under one email.">
          <Button label="Sign in" onPress={() => router.push({ pathname: "/sign-in", params: { why: "book" } })} />
        </Notice>
      ) : catalogue.isError ? (
        <Trouble title="We couldn’t open the checkout." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
      ) : catalogue.data ? (
        <Notice title="This date isn’t open any more." text="Go back and pick another one.">
          <Button label="Back to the trip" onPress={back} />
        </Notice>
      ) : (
        <View style={styles.ghost} accessible accessibilityRole="progressbar" accessibilityLabel="Loading the checkout">
          <Ghost style={{ height: 34, width: "60%" }} />
          <Ghost style={{ height: 96, borderRadius: 24 }} />
          <Ghost style={{ height: 56, borderRadius: 16 }} />
          <Ghost style={{ height: 56, borderRadius: 16 }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.surface }, back: { paddingHorizontal: space.gutter }, ghost: { padding: space.gutter, gap: space.l } });
