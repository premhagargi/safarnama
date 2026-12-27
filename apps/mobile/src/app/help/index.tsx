import { router } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ANSWERS, STATE, useQuestions } from "~/features/help/data";
import { withGuest } from "~/features/signin/ask";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { call } from "~/lib/call";
import { usePull } from "~/lib/pull";
import { useGuest } from "~/lib/session";
import { PHONE } from "~/lib/site";
import { color, radius, space } from "~/theme/tokens";
import { Fold } from "~/ui/Fold";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Ghost } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function HelpScreen() {
  const { bottom } = useSafeAreaInsets();
  const guest = useGuest();
  const questions = useQuestions();
  const { pulling, refresh } = usePull(() => questions.refetch({ throwOnError: true }));
  const write = () => withGuest("help", () => router.push("/help/new"));
  return (
    <Page title="Help" onBack={goBack("/account")}>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]} refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} enabled={Boolean(guest)} colors={[color.action]} />}>
        <View style={styles.two}>
          <Press onPress={write} accessibilityLabel="Write to us" style={[styles.way, { backgroundColor: color.sky }]}>
            <Icon name="message" size={26} />
            <View>
              <Txt as="strong">Write to us</Txt>
              <Txt as="small" tone="soft">
                We answer here and by email
              </Txt>
            </View>
          </Press>
          <Press onPress={() => void call()} accessibilityLabel={`Call us on ${PHONE.display}`} style={[styles.way, { backgroundColor: color.sage }]}>
            <Icon name="phone" size={26} />
            <View>
              <Txt as="strong">Call us</Txt>
              <Txt as="small" tone="soft">
                {PHONE.display}
              </Txt>
            </View>
          </Press>
        </View>

        {guest ? (
          questions.data && questions.data.length > 0 ? (
            <View>
              <Txt as="title" accessibilityRole="header">
                Your questions
              </Txt>
              {questions.data.map((q) => {
                const state = STATE[q.status] ?? STATE.OPEN!;
                return (
                  <Press key={q.id} onPress={() => router.push({ pathname: "/help/[number]", params: { number: q.ticketNumber } })} give={0.985} accessibilityLabel={`${q.subject}. ${state.text}`} style={styles.row}>
                    <View style={styles.fill}>
                      <Txt as="strong" numberOfLines={1}>
                        {q.subject}
                      </Txt>
                      <Txt as="small" tone="muted" numberOfLines={1}>
                        {q.lastMessage?.message ?? q.ticketNumber}
                      </Txt>
                      <Txt as="smallStrong" tone={state.tone === "you" ? "action" : "soft"}>
                        {state.text}
                      </Txt>
                    </View>
                    <Icon name="chevronRight" size={18} color={color.inkMuted} />
                  </Press>
                );
              })}
            </View>
          ) : questions.isPending ? (
            <Ghost style={{ height: 76, borderRadius: radius.field }} />
          ) : questions.isError ? (
            <Press onPress={() => void questions.refetch()} style={styles.again}>
              <Txt tone="soft">We couldn’t load your questions. {explain(questions.error)}</Txt>
              <Txt as="label" tone="action">
                Try again
              </Txt>
            </Press>
          ) : null
        ) : null}

        <View>
          <Txt as="title" accessibilityRole="header">
            Asked often
          </Txt>
          {ANSWERS.map((a) => (
            <Fold key={a.q} title={a.q}>
              <Txt tone="soft">{a.a}</Txt>
            </Fold>
          ))}
        </View>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.s, gap: space.xl },
  two: { flexDirection: "row", gap: space.m },
  way: { flex: 1, minHeight: 128, padding: space.l, borderRadius: radius.panel, justifyContent: "space-between", gap: space.m },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 84, paddingVertical: space.s, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  fill: { flex: 1 },
  again: { gap: space.xs, minHeight: 48 },
});
