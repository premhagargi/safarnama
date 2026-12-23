import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { visaRuleFor } from "@/lib/visas/rules";
import { namesOf, placeOf, useBookings, useDocs } from "~/features/booked/bookings";
import { IdForm } from "~/features/documents/IdForm";
import { VisaForm } from "~/features/documents/VisaForm";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { useCatalogue } from "~/lib/catalogue";
import { space } from "~/theme/tokens";
import { Page } from "~/ui/Page";
import { Ghost, Notice, Trouble } from "~/ui/States";

/** One traveller's passport, ID or visa. */
export default function DocumentScreen() {
  const { number, t, visa } = useLocalSearchParams<{ number: string; t?: string; visa?: string }>();
  const catalogue = useCatalogue();
  const { data } = catalogue;
  const bookings = useBookings();
  const booking = bookings.data?.find((b) => b.bookingNumber === number);
  const papers = useDocs(booking);
  const back = goBack({ pathname: "/documents/[number]", params: { number } });
  const index = Number(t ?? 0);

  if (booking && papers.data && data) {
    const { trip, departure } = placeOf(booking, data.trips);
    const name = namesOf(booking)[index]?.trim() ?? "";
    const rule = trip && departure ? visaRuleFor(trip.destination, departure.start) : null;
    if (visa === "1" && rule && rule.route !== "NONE") return <VisaForm booking={booking.bookingNumber} index={index} name={name} rule={rule} onBack={back} />;
    if (departure) return <IdForm booking={booking.bookingNumber} index={index} name={name} passportOnly={papers.data.passport} tripEnds={departure.end} onBack={back} />;
  }
  const broken = [bookings, papers, catalogue].find((q) => q.isError && !q.data);
  return (
    <Page title="Add a document" onBack={back}>
      {broken ? (
        <Trouble title="We couldn’t open this." text={explain(broken.error)} onRetry={() => void Promise.all([bookings, papers, catalogue].filter((q) => q.isError).map((q) => q.refetch()))} busy={broken.isFetching} />
      ) : bookings.isPending || papers.isLoading || !data ? (
        <View style={styles.wait} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
          <Ghost style={{ height: 56, borderRadius: 16 }} />
          <Ghost style={{ height: 56, borderRadius: 16 }} />
          <Ghost style={{ height: 108, borderRadius: 16 }} />
        </View>
      ) : (
        <Notice title="Nothing to send here." text="Go back to the trip to see what it needs." />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({ wait: { padding: space.gutter, gap: space.xl } });
