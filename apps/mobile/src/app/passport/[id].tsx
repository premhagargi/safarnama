import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { PassportForm } from "~/features/people/PassportForm";
import { usePeople } from "~/features/people/data";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { space } from "~/theme/tokens";
import { Page } from "~/ui/Page";
import { Ghost, Notice, Trouble } from "~/ui/States";

export default function PassportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const people = usePeople();
  const back = goBack("/people");
  const person = people.rows?.find((p) => p.id === id);
  // Waits for the saved one, so the form never opens empty over a passport that is there.
  const error = (people.rows ? null : people.error) ?? people.passportsError;
  if (person && !people.waiting && !error) return <PassportForm person={person} onBack={back} />;
  return (
    <Page title="Passport" onBack={back}>
      {error ? (
        <Trouble title="We couldn’t load this passport." text={explain(error)} onRetry={() => void people.refetch()} busy={people.busy} />
      ) : people.rows && !person ? (
        <Notice title="We couldn’t find them." text="They may have been removed on another device." />
      ) : (
        <View style={styles.wait} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
          <Ghost style={{ height: 56, borderRadius: 16 }} />
          <Ghost style={{ height: 56, borderRadius: 16 }} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({ wait: { padding: space.gutter, gap: space.xl } });
