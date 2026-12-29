import { router } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ANSWERS, STATE, useQuestions } from "~/features/help/data";
import { useBarRoom } from "~/features/bar/room";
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
import { RowLink } from "~/ui/RowLink";
import { Ghost } from "~/ui/States";
import { Txt } from "~/ui/Txt";

/** Ways to reach us, what the guest already asked, and the answers people look for most. */
export function HelpPage({ inBar = false }: { inBar?: boolean }) {
  const room = useBarRoom();
  const { bottom } = useSafeAreaInsets();
  const guest = useGuest();
  const questions = useQuestions();
  const { pulling, refresh } = usePull(() => questions.refetch({ throwOnError: true }));
  const write = () => withGuest("help", () => router.push("/help/new"));
  return (
    <Page title="Help" onBack={inBar ? undefined : goBack("/account")}>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: inBar ? room : bottom + space.xl }]} refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} enabled={Boolean(guest)} colors={[color.action]} />}>
        <View style={styles.two}>
          <Press onPress={write} accessibilityLabel="Write to us" style={[styles.way, { backgroundColor: color.sky }]}>
            <Icon name="message" size={22} />
            <View>
              <Txt as="strong">Write to us</Txt>
              <Txt as="small" tone="soft">
                We answer here and by email
              </Txt>
            </View>
          </Press>
          <Press onPress={() => void call()} accessibilityLabel={`Call us on ${PHONE.display}`} style={[styles.way, { backgroundColor: color.sage }]}>
            <Icon name="phone" size={22} />
            <View>
              <Txt as="strong">Call us</Txt>
              <Txt as="small" tone="soft">
                {PHONE.display}
              </Txt>
            </View>
          </Press>
        </View>

        <View style={styles.rows}>
          <RowLink icon="search" title="Check a booking" detail="With its number and your email or phone" onPress={() => router.push("/status")} />
          <RowLink icon="route" title="Ask about a trip" detail="Dates, a private trip, or what would suit you" onPress={() => router.push("/enquire")} />
        </View>

        {guest ? (
          questions.data && questions.data.length > 0 ? (
            <View style={styles.tickets}>
              <Txt as="title" accessibilityRole="header">
                Your questions
              </Txt>
              {/* Each question is its own card, so one never runs into the next. */}
              {questions.data.map((q) => {
                const state = STATE[q.status] ?? STATE.OPEN!;
                return (
                  <Press key={q.id} onPress={() => router.push({ pathname: "/help/[number]", params: { number: q.ticketNumber } })} give={0.985} accessibilityLabel={`${q.subject}. ${state.text}`} style={[styles.ticket, state.tone === "over" && styles.ticketOver]}>
                    <View style={styles.ticketTop}>
                      <Txt as="strong" numberOfLines={1} style={styles.fill}>
                        {q.subject}
                      </Txt>
                      <View style={[styles.pill, state.tone === "you" ? styles.pillYou : state.tone === "us" ? styles.pillUs : null]}>
                        <View style={[styles.dot, { backgroundColor: state.tone === "you" ? color.action : state.tone === "us" ? color.ok : color.inkMuted }]} />
                        <Txt as="smallStrong" tone={state.tone === "over" ? "muted" : "ink"}>
                          {state.text}
                        </Txt>
                      </View>
                    </View>
                    <View style={styles.ticketBottom}>
                      <Txt as="small" tone="muted" numberOfLines={2} style={styles.fill}>
                        {q.lastMessage?.message ?? q.ticketNumber}
                      </Txt>
                      <Icon name="chevronRight" size={16} color={color.inkMuted} />
                    </View>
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
  rows: { marginTop: -space.m },
  way: { flex: 1, minHeight: 108, padding: space.l, borderRadius: radius.panel, justifyContent: "space-between", gap: space.m },
  tickets: { gap: space.m },
  ticket: { padding: space.l, gap: space.s, borderRadius: radius.panel, backgroundColor: "#ffffff", borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, boxShadow: "0 6px 16px -10px rgba(28, 27, 33, 0.28)" },
  // Finished ones step back a little, so open ones are the first thing seen.
  ticketOver: { backgroundColor: color.surface, boxShadow: "none" },
  ticketTop: { flexDirection: "row", alignItems: "center", gap: space.m },
  ticketBottom: { flexDirection: "row", alignItems: "center", gap: space.m },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: color.sunk, flexShrink: 0 },
  pillYou: { backgroundColor: "#fbe3e7" },
  pillUs: { backgroundColor: "#e3efe6" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  fill: { flex: 1 },
  again: { gap: space.xs, minHeight: 48 },
});
