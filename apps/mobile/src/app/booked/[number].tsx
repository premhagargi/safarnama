import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookedPage } from "~/features/booked/BookedPage";
import { useBookings } from "~/features/booked/bookings";
import { withGuest } from "~/features/signin/ask";
import { explain } from "~/lib/api";
import { useGuest } from "~/lib/session";
import { MorphScreen, useMorph } from "~/morph/target";
import { useFrame } from "~/theme/frame";
import { space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Ghost, Notice, Trouble } from "~/ui/States";

export default function BookedScreen() {
  const { number, fresh } = useLocalSearchParams<{ number: string; fresh?: string }>();
  const bookings = useBookings();
  const booking = bookings.data?.find((b) => b.bookingNumber === number);
  return <MorphScreen>{booking ? <BookedPage booking={booking} fresh={fresh === "1"} refresh={(opts) => bookings.refetch(opts)} /> : <NotYet bookings={bookings} />}</MorphScreen>;
}

function NotYet({ bookings }: { bookings: ReturnType<typeof useBookings> }) {
  const { close } = useMorph();
  const { top } = useSafeAreaInsets();
  const { hero } = useFrame();
  const guest = useGuest();
  if (guest !== null && (bookings.isPending || bookings.isFetching))
    return (
      <View>
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading your booking">
        <Ghost style={{ height: hero, borderRadius: 0 }} />
        <View style={styles.ghost}>
          <Ghost style={{ height: 132, borderRadius: 24 }} />
          <Ghost style={{ height: 20, width: "60%" }} />
          <Ghost style={{ height: 20, width: "72%" }} />
        </View>
      </View>
        <View style={[styles.over, { top: top + space.s }]}>
          <RoundButton icon="arrowLeft" label="Back" onPress={close} />
        </View>
      </View>
    );
  return (
    <View style={{ paddingTop: top + space.s }}>
      <View style={styles.back}>
        <RoundButton icon="arrowLeft" label="Back" onPress={close} />
      </View>
      {guest === null ? (
        <Notice title="Sign in to see this booking." text="Use the email you booked with.">
          <Button label="Sign in" onPress={() => withGuest("trips")} />
        </Notice>
      ) : bookings.isError ? (
        <Trouble title="We couldn’t load this booking." text={`${explain(bookings.error)} The booking itself is safe.`} onRetry={() => void bookings.refetch()} />
      ) : (
        <Notice title="This booking isn’t on your account." text="It may be under another email. Sign in with that one, or call us." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ back: { paddingHorizontal: space.gutter }, over: { position: "absolute", left: space.gutter }, ghost: { padding: space.gutter, gap: space.l } });
