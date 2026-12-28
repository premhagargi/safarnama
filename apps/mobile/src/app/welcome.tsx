import { router } from "expo-router";
import { StyleSheet } from "react-native";
import { SignInStage } from "~/features/signin/SignInStage";
import { useSignIn } from "~/features/signin/useSignIn";
import { welcomedStore } from "~/lib/prefs";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

const go = () => {
  welcomedStore.set(true);
  router.replace("/");
};

/** The first time the app opens, and never again. Signing in is offered, not asked for: Skip is as easy to reach. */
export default function Welcome() {
  const flow = useSignIn(go);
  return (
    <SignInStage
      flow={flow}
      why="Hosted trips that fit the leave you have."
      corner={
        <Press onPress={go} accessibilityLabel="Skip, and look at the trips" style={styles.skip}>
          <Txt as="label" tone="cream">
            Skip
          </Txt>
        </Press>
      }
    />
  );
}

const styles = StyleSheet.create({ skip: { height: 44, paddingHorizontal: space.gutter, borderRadius: radius.pill, backgroundColor: color.onPhoto, alignItems: "center", justifyContent: "center" } });
