import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { BackHandler, StyleSheet, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { AGAIN, takeNext } from "~/features/signin/ask";
import { SignInStage } from "~/features/signin/SignInStage";
import { useSignIn } from "~/features/signin/useSignIn";
import { FADE, SHEET } from "~/theme/motion";
import { RoundButton } from "~/ui/Button";

/** Rises over whatever the guest was doing. Done, it drops away and they carry on right there. */
export default function SignInScreen() {
  const { why } = useLocalSearchParams<{ why?: string }>();
  const { height } = useWindowDimensions();
  const calm = useReducedMotion();
  const t = useSharedValue(0);
  const leaving = useRef(false);
  useEffect(() => {
    t.set(calm ? withTiming(1, FADE) : withSpring(1, SHEET));
  }, [calm, t]);

  const close = useCallback(
    (after?: () => void) => {
      if (leaving.current) return;
      leaving.current = true;
      const gone = () => {
        if (router.canGoBack()) router.back();
        else router.replace("/");
        if (after) requestAnimationFrame(after);
      };
      const done = (finished?: boolean) => {
        "worklet";
        if (finished) scheduleOnRN(gone);
      };
      t.set(calm ? withTiming(0, FADE, done) : withSpring(0, SHEET, done));
    },
    [calm, t]
  );
  // Signed in: the aeroplane window covers the page by now, so it can simply go.
  const flow = useSignIn(() => {
    if (leaving.current) return;
    leaving.current = true;
    const then = takeNext();
    if (router.canGoBack()) router.back();
    else router.replace("/");
    if (then) requestAnimationFrame(then);
  });
  // Closed without signing in: what was waiting for it is dropped.
  useEffect(() => () => void takeNext(), []);

  const { step, busy, changeEmail } = flow;
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        // Back from the code goes to the email, not out of the page.
        if (step === "code" && !busy) changeEmail();
        else if (step === "email") close();
        return true;
      });
      return () => sub.remove();
    }, [step, busy, changeEmail, close])
  );
  const page = useAnimatedStyle(() => ({ opacity: calm ? t.get() : 1, transform: [{ translateY: calm ? 0 : (1 - t.get()) * height }] }));
  return (
    <Animated.View style={[styles.fill, page]} accessibilityViewIsModal>
      <SignInStage flow={flow} why={why === "again" ? AGAIN : undefined} corner={<RoundButton icon="close" label="Close" on="photo" onPress={() => close()} />} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
