import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { takeNext, WHY, type Why } from "~/features/signin/ask";
import { CodeStep } from "~/features/signin/CodeStep";
import { EmailStep } from "~/features/signin/EmailStep";
import { useKeyboardUp, useSignIn } from "~/features/signin/useSignIn";
import { space } from "~/theme/tokens";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Txt } from "~/ui/Txt";

/** Over whatever the guest was doing, which stays in view. Done, it slides away and they carry on. */
export default function SignInScreen() {
  const { why } = useLocalSearchParams<{ why?: string }>();
  const [title, setTitle] = useState("Sign in or sign up");
  return (
    <Sheet title={title}>
      <Body why={why && why in WHY ? (why as Why) : "account"} onTitle={setTitle} />
    </Sheet>
  );
}

function Body({ why, onTitle }: { why: Why; onTitle: (title: string) => void }) {
  const { close } = useSheet();
  const flow = useSignIn(() => close(takeNext()));
  const typing = useKeyboardUp();
  const onEmail = flow.step === "email";
  useEffect(() => onTitle(onEmail ? "Sign in or sign up" : "Enter the code"), [onEmail, onTitle]);
  // Closed without signing in: what was waiting for it is dropped.
  useEffect(() => () => void takeNext(), []);
  // The code step keeps the email step's height, so the drawer doesn't jump between them.
  const [tall, setTall] = useState(0);
  return (
    <View style={[styles.body, { minHeight: onEmail ? undefined : tall || 388 }]} onLayout={(e) => onEmail && setTall(e.nativeEvent.layout.height)}>
      {onEmail ? (
        <>
          <Txt tone="muted" style={styles.why}>
            {WHY[why]}
          </Txt>
          <EmailStep flow={flow} />
        </>
      ) : (
        <CodeStep flow={flow} typing={typing} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter },
  why: { marginBottom: space.l },
});
