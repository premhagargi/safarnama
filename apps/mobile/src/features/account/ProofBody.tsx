import { StyleSheet, View } from "react-native";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { CodeBoxes } from "../signin/CodeBoxes";
import { openMail } from "../signin/mailApp";
import type { Proof } from "./useProof";

/** Ask for the code, then type it. The sixth digit goes ahead by itself. */
export function ProofBody({ proof, text, working }: { proof: Proof; text: string; /** Said while the code is being used, like "Deleting your account". */ working: string }) {
  const { email, sent, code, setCode, busy, error, send } = proof;
  return (
    <View style={styles.body}>
      <Txt tone="soft">{text}</Txt>
      {sent ? (
        <>
          <Txt as="label">The code we sent to {email}</Txt>
          <CodeBoxes value={code} onChange={setCode} look={error ? "wrong" : "plain"} busy={busy !== null} />
        </>
      ) : null}
      <Txt as="small" accessibilityLiveRegion="assertive" style={[styles.line, error ? styles.fix : null]}>
        {error ?? (busy === "checking" ? working : sent ? "Type all six digits and it goes ahead." : `We’ll email a code to ${email}, to be sure it’s you.`)}
      </Txt>
      {sent ? (
        <>
          <Button label="Open mail" kind="quiet" onPress={() => void openMail(email)} disabled={busy !== null} />
          <Press onPress={() => void send()} disabled={busy !== null} style={styles.again}>
            <Txt as="label" tone="action">
              Send another code
            </Txt>
          </Press>
        </>
      ) : (
        <Button label="Email me a code" busyLabel="Sending the code" busy={busy === "sending"} onPress={() => void send()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, gap: space.m },
  line: { minHeight: 40, color: color.inkMuted },
  fix: { color: color.actionPressed },
  again: { minHeight: 48, alignItems: "center", justifyContent: "center" },
});
