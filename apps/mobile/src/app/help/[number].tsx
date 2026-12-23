import * as Crypto from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { STATE, useTalk, type Message } from "~/features/help/data";
import { api, ApiError, explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { haptic } from "~/lib/haptics";
import { queryClient } from "~/lib/query";
import { color, radius, space, TAP, type } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Ghost, Trouble } from "~/ui/States";
import { growth, Txt } from "~/ui/Txt";

const WHEN = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
interface Out {
  key: string;
  text: string;
  failed: string | null;
}

export default function TalkScreen() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const { bottom } = useSafeAreaInsets();
  const talk = useTalk(number);
  const [text, setText] = useState("");
  /** Written but not answered for yet by the site. Each keeps its key, so trying again never sends it twice. */
  const [out, setOut] = useState<Out[]>([]);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const closed = talk.data?.status === "CLOSED";

  const send = async (m: Out) => {
    setOut((now) => [...now.filter((o) => o.key !== m.key), { ...m, failed: null }]);
    try {
      await api(`/api/support/tickets/${encodeURIComponent(number)}/messages`, { body: { message: m.text }, idempotencyKey: m.key, timeoutMs: 30_000 });
      await talk.refetch();
      setOut((now) => now.filter((o) => o.key !== m.key));
      void queryClient.invalidateQueries({ queryKey: ["mine", "questions"] });
    } catch (e) {
      haptic.fix();
      setOut((now) => now.map((o) => (o.key === m.key ? { ...o, failed: e instanceof ApiError && e.offline ? "You’re offline. Tap to send it again." : e instanceof ApiError && !e.retryable ? e.message : "Not sent. Tap to try again." } : o)));
    }
  };
  const submit = () => {
    const words = text.trim();
    if (!words) return;
    haptic.tick();
    setText("");
    void send({ key: Crypto.randomUUID(), text: words, failed: null });
  };

  return (
    <Page title={talk.data?.subject ?? "Your question"} onBack={goBack("/help")}>
      {talk.data ? (
        <>
          <ScrollView ref={list} style={styles.fill} contentContainerStyle={styles.body} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })} keyboardDismissMode="interactive">
            <Txt as="small" tone="muted" style={styles.center}>
              {STATE[talk.data.status]?.text ?? "With us"}. We also answer by email.
            </Txt>
            {talk.data.messages.map((m) => (
              <Bubble key={m.id} message={m} />
            ))}
            {out.map((m) => (
              <View key={m.key} style={[styles.bubble, styles.mine, styles.going]} accessible accessibilityLabel={`You: ${m.text}. ${m.failed ? "Not sent" : "Sending"}`}>
                <Txt>{m.text}</Txt>
                {m.failed ? (
                  <Press onPress={() => void send(m)} style={styles.retry} accessibilityLabel="Not sent. Try again">
                    <Txt as="smallStrong" tone="action">
                      {m.failed}
                    </Txt>
                  </Press>
                ) : (
                  <Txt as="small" tone="muted">
                    Sending
                  </Txt>
                )}
              </View>
            ))}
          </ScrollView>
          <KeyboardStickyView offset={{ opened: bottom }}>
            {closed ? (
              <Txt tone="muted" style={[styles.closed, { paddingBottom: bottom + space.l }]}>
                This one is closed. Write to us again if you need anything else.
              </Txt>
            ) : (
              <View style={[styles.foot, { paddingBottom: Math.max(bottom, space.m) }]}>
                <TextInput value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor={color.inkMuted} accessibilityLabel="Write a message" multiline maxLength={5000} maxFontSizeMultiplier={growth("body")} selectionColor={color.action} cursorColor={color.action} style={styles.input} />
                <Press onPress={submit} disabled={!text.trim()} faded={!text.trim()} give={0.92} accessibilityLabel="Send" style={styles.send}>
                  <Icon name="arrowUp" size={22} color={color.onAction} stroke={2.2} />
                </Press>
              </View>
            )}
          </KeyboardStickyView>
        </>
      ) : talk.isError ? (
        <Trouble title="We couldn’t open this one." text={explain(talk.error)} onRetry={() => void talk.refetch()} busy={talk.isFetching} />
      ) : (
        <View style={styles.body} accessible accessibilityRole="progressbar" accessibilityLabel="Loading the messages">
          <Ghost style={{ height: 72, width: "72%", borderRadius: radius.field, alignSelf: "flex-end" }} />
          <Ghost style={{ height: 96, width: "78%", borderRadius: radius.field }} />
        </View>
      )}
    </Page>
  );
}

function Bubble({ message: m }: { message: Message }) {
  const mine = m.senderRole === "CUSTOMER";
  if (m.senderRole === "SYSTEM")
    return (
      <Txt as="small" tone="muted" style={styles.center}>
        {m.message}
      </Txt>
    );
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.ours]} accessible accessibilityLabel={`${mine ? "You" : m.senderName}: ${m.message}`}>
      {mine ? null : <Txt as="smallStrong">{m.senderName}</Txt>}
      <Txt>{m.message}</Txt>
      <Txt as="small" tone={mine ? "soft" : "muted"}>
        {WHEN.format(new Date(m.createdAt))}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { padding: space.gutter, gap: space.m },
  center: { textAlign: "center" },
  bubble: { maxWidth: "84%", paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: 20, gap: 2 },
  mine: { alignSelf: "flex-end", backgroundColor: color.sky, borderBottomRightRadius: 6 },
  ours: { alignSelf: "flex-start", backgroundColor: color.sunk, borderBottomLeftRadius: 6 },
  going: { opacity: 0.9 },
  retry: { minHeight: 44, justifyContent: "center" },
  closed: { padding: space.gutter, textAlign: "center" },
  foot: { flexDirection: "row", alignItems: "flex-end", gap: space.s, paddingHorizontal: space.gutter, paddingTop: space.m, backgroundColor: color.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  input: { ...type.body, flex: 1, minHeight: TAP, maxHeight: 140, paddingHorizontal: space.l, paddingTop: 12, paddingBottom: 12, borderRadius: 24, backgroundColor: color.sunk, color: color.ink, outlineStyle: "none" as never },
  send: { width: TAP, height: TAP, borderRadius: TAP / 2, backgroundColor: color.action, alignItems: "center", justifyContent: "center" },
});
