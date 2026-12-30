/**
 * A booking split between the group (the site's src/lib/split-pay.ts): who has
 * paid, a link to send each friend who hasn't, and the lead's way to pay the rest.
 * After 48 hours, what's unpaid is the lead's to pay, and the booking stays.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Platform, Share, StyleSheet, View } from "react-native";
import { api, explain } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { SITE_URL } from "~/lib/site";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Ghost } from "~/ui/States";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

type PartShare = { id: string; position: number; label: string; amount: number; dueAt: string; paidAt: string | null; paidByLead: boolean; path: string | null };
type Split = { ready: boolean; shares: PartShare[]; summary: { left: number; unpaid: number; windowClosed: boolean; dueAt: string | null } | null };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export const splitKey = (n: string) => ["mine", "split", n] as const;

export function useSplit(bookingNumber: string, on = true) {
  return useQuery({
    queryKey: splitKey(bookingNumber),
    queryFn: ({ signal }) => api<Split>(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/split`, { signal }),
    enabled: on,
    staleTime: 15_000,
  });
}

/** Pays the lead's own share, or everything still unpaid. */
export function usePayShare(bookingNumber: string, refresh: () => Promise<unknown>) {
  const client = useQueryClient();
  const [busy, setBusy] = useState<"mine" | "rest" | null>(null);
  const pay = async (what: "mine" | "rest") => {
    if (busy) return;
    setBusy(what);
    try {
      await api(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/split`, { body: { pay: what }, timeoutMs: 60_000 });
      haptic.done();
      toast(what === "mine" ? "Your share is paid." : "Everything is paid.");
      await Promise.all([refresh(), client.invalidateQueries({ queryKey: splitKey(bookingNumber) }), client.invalidateQueries({ queryKey: ["live"] })]);
    } catch (e) {
      haptic.fix();
      toast(`${explain(e)} Nothing was charged.`);
    } finally {
      setBusy(null);
    }
  };
  return { pay, busy };
}

export function SplitPart({ bookingNumber, refresh }: { bookingNumber: string; refresh: () => Promise<unknown> }) {
  const split = useSplit(bookingNumber);
  const { pay, busy } = usePayShare(bookingNumber, refresh);
  const s = split.data;
  if (split.isPending) return <Ghost style={styles.ghost} />;
  if (!s?.ready || !s.summary || !s.shares.length) return null;
  const { summary } = s;

  const send = async (x: PartShare) => {
    const url = `${SITE_URL}${x.path}`;
    const words = `Your share of our trip is ${rupees(x.amount)}. Pay it here:`;
    try {
      await Share.share(Platform.OS === "ios" ? { url, message: words } : { title: "Your share of the trip", message: `${words}\n${url}` });
    } catch {
      toast("Sharing didn’t open. Try again.");
    }
  };

  return (
    <View style={styles.part}>
      <Txt as="title" accessibilityRole="header">
        Who has paid
      </Txt>
      {s.shares.map((x) => (
        <View key={x.id} style={styles.row}>
          <View style={styles.grow}>
            <Txt as="strong">
              {x.label}
              {x.position === 1 ? <Txt tone="muted">, you</Txt> : null}
            </Txt>
            <Txt as="small" tone="muted">
              {rupees(x.amount)}
              {x.paidAt ? (x.paidByLead && x.position !== 1 ? ", paid by you" : ", paid") : ", not paid yet"}
            </Txt>
          </View>
          {x.paidAt ? (
            <Icon name="check" size={20} color={color.ink} />
          ) : x.position === 1 ? (
            <Button label="Pay" busyLabel="Paying" busy={busy === "mine"} onPress={() => void pay("mine")} />
          ) : (
            <Press onPress={() => void send(x)} accessibilityLabel={`Send ${x.label} their payment link`} style={styles.send}>
              <Icon name="upload" size={18} color={color.ink} />
              <Txt as="label">Send link</Txt>
            </Press>
          )}
        </View>
      ))}
      {summary.unpaid > 0 ? (
        <>
          <Txt tone="soft">
            {summary.windowClosed
              ? `The 48 hours are up, so the ${rupees(summary.left)} still unpaid is yours to pay. The booking stays.`
              : `Everyone has until ${when(summary.dueAt!)} to pay. After that, you pay what’s left and the booking stays.`}
          </Txt>
          <Button label={`Pay the rest, ${rupees(summary.left)}`} busyLabel="Paying" busy={busy === "rest"} kind={summary.windowClosed ? "primary" : "quiet"} onPress={() => void pay("rest")} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  part: { gap: space.m },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  grow: { flex: 1 },
  send: { flexDirection: "row", alignItems: "center", gap: space.s, minHeight: 44, paddingHorizontal: space.m, borderRadius: 999, backgroundColor: color.sunk },
  ghost: { height: 160, borderRadius: 18 },
});
