import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { copyText } from "~/lib/copy";
import { dayText } from "~/lib/dates";
import { rupees } from "~/lib/money";
import { usePull } from "~/lib/pull";
import { useGuest } from "~/lib/session";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";
import { useBarRoom } from "../bar/room";
import { withGuest } from "../signin/ask";
import { live, type WalletData } from "./rules";

function useWallet() {
  const guest = useGuest();
  return useQuery({ queryKey: ["mine", "wallet"], queryFn: ({ signal }) => api<WalletData>("/api/user/wallet", { signal }), enabled: Boolean(guest), staleTime: 60_000, meta: { keep: true } });
}

/** Travel credit, vouchers, and where each rupee of it came from. */
export function WalletPage({ inBar = false }: { inBar?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const room = useBarRoom();
  const guest = useGuest();
  const wallet = useWallet();
  const { pulling, refresh } = usePull(() => wallet.refetch({ throwOnError: true }));
  const w = wallet.data;
  const vouchers = w ? live(w.coupons) : [];
  return (
    <Page title="Wallet" onBack={inBar ? undefined : goBack("/account")}>
      {guest === null ? (
        <Notice title="Your travel credit lives here." text="With your member number, your vouchers, and what you earned on each trip.">
          <Button label="Sign in" onPress={() => withGuest("account")} />
        </Notice>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, { paddingBottom: inBar ? room : bottom + space.xl }]} refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} colors={[color.action]} />}>
          {w ? (
            <>
              <View style={styles.card}>
                <LinearGradient colors={["#33303a", "#1c1b21"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <View accessible accessibilityLabel={`Travel credit, ${rupees(w.creditBalance)}`}>
                  <Txt as="small" tone="creamDim">
                    Travel credit
                  </Txt>
                  <Txt as="place" tone="cream">
                    {rupees(w.creditBalance)}
                  </Txt>
                </View>
                <Press onPress={() => copyText(w.memberNumber, "Member number")} accessibilityLabel={`${w.tier}. Member number ${w.memberNumber}. Copy it`} style={styles.member}>
                  <View style={styles.fill}>
                    <Txt as="small" tone="creamDim">
                      {w.tier}
                    </Txt>
                    <Txt as="label" tone="cream">
                      {w.memberNumber}
                    </Txt>
                  </View>
                  <Icon name="copy" size={18} color={color.cream} />
                </Press>
              </View>
              <Txt as="small" tone="muted">
                Credit and vouchers can’t be used at checkout yet.
              </Txt>

              {vouchers.length > 0 ? (
                <View style={styles.part}>
                  <Txt as="heading" accessibilityRole="header">
                    Vouchers
                  </Txt>
                  {vouchers.map((c, i) => (
                    <Animated.View key={c.code} entering={FadeInDown.duration(280).delay(i * 50)} style={styles.voucher}>
                      <View style={styles.cut}>
                        <Txt as="heading" tone="action">
                          {c.discountType === "PERCENT" ? `${c.discountValue}%` : rupees(c.discountValue)}
                        </Txt>
                        <Txt as="tab" tone="action">
                          OFF
                        </Txt>
                      </View>
                      <View style={styles.voucherWords}>
                        <Txt as="label">{c.title}</Txt>
                        <Txt as="small" tone="muted">
                          {[c.minOrderValue ? `Over ${rupees(c.minOrderValue)}` : "", c.expiresAt ? `until ${dayText(c.expiresAt.slice(0, 10))}` : ""].filter(Boolean).join(", ") || "On any trip"}
                        </Txt>
                        <Press onPress={() => copyText(c.code, "Code")} hitSlop={8} accessibilityLabel={`Copy the code ${c.code}`} style={styles.code}>
                          <Txt as="smallStrong" tone="action">
                            {c.code}
                          </Txt>
                          <Icon name="copy" size={14} color={color.action} />
                        </Press>
                      </View>
                    </Animated.View>
                  ))}
                </View>
              ) : null}

              <View style={styles.part}>
                <Txt as="heading" accessibilityRole="header">
                  Activity
                </Txt>
                {w.ledger.length === 0 ? <Txt tone="muted">Credit you earn or spend on trips shows up here, with the date.</Txt> : null}
                <View>
                  {w.ledger.map((l) => (
                    <View key={l.id} style={styles.entry} accessible accessibilityLabel={`${l.title}. ${l.type === "CREDIT" ? "Plus" : "Minus"} ${rupees(l.amount)}. ${dayText(l.date.slice(0, 10))}`}>
                      <View style={styles.fill}>
                        <Txt as="label">{l.title}</Txt>
                        <Txt as="small" tone="muted">
                          {dayText(l.date.slice(0, 10))}
                        </Txt>
                      </View>
                      <Txt as="label" tone={l.type === "CREDIT" ? "ok" : "ink"}>
                        {l.type === "CREDIT" ? "+" : "−"}
                        {rupees(l.amount)}
                      </Txt>
                    </View>
                  ))}
                </View>
              </View>
              <Button label="See how the Club works" kind="quiet" onPress={() => router.push("/club")} />
            </>
          ) : wallet.isError ? (
            <Trouble title="We couldn’t load your wallet." text={explain(wallet.error)} onRetry={() => void wallet.refetch()} busy={wallet.isFetching} />
          ) : (
            <View style={styles.wait} accessible accessibilityRole="progressbar" accessibilityLabel="Loading your wallet">
              <Ghost style={{ height: 158, borderRadius: radius.panel }} />
              <Ghost style={{ height: 84, borderRadius: radius.field }} />
              <Ghost style={{ height: 84, borderRadius: radius.field }} />
            </View>
          )}
        </ScrollView>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.s, gap: space.m },
  fill: { flex: 1 },
  card: { borderRadius: radius.panel, overflow: "hidden", padding: space.gutter, gap: space.gutter },
  member: { flexDirection: "row", alignItems: "center", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255, 246, 234, 0.25)", paddingTop: space.m },
  part: { gap: space.m, paddingTop: space.m },
  voucher: { flexDirection: "row", borderRadius: radius.field, backgroundColor: "#ffffff", borderWidth: 1, borderColor: color.line, overflow: "hidden" },
  cut: { width: 92, alignItems: "center", justifyContent: "center", backgroundColor: "#fdf0ee", borderRightWidth: 1, borderRightColor: "#eec3ca", borderStyle: "dashed" },
  voucherWords: { flex: 1, padding: space.m, gap: 2 },
  code: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", minHeight: 28 },
  entry: { flexDirection: "row", gap: space.l, paddingVertical: space.m, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  wait: { gap: space.m },
});
