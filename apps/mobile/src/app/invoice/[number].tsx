import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { InvoiceParty, InvoiceView } from "@/lib/invoice/types";
import { exact, invoiceHtml, onDay, partyLines, sums, titleOf } from "~/features/booked/invoice";
import { withGuest } from "~/features/signin/ask";
import { api, ApiError, explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { haptic } from "~/lib/haptics";
import { report } from "~/lib/report";
import { useGuest } from "~/lib/session";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Page } from "~/ui/Page";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

/** The invoice as a PDF, to wherever the guest wants it. */
async function send(view: InvoiceView) {
  const html = invoiceHtml(view);
  if (Platform.OS === "web" || !(await Sharing.isAvailableAsync())) return void (await Print.printAsync({ html }));
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: `${titleOf(view)} ${view.invoice.number}` });
}

export default function InvoiceScreen() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const guest = useGuest();
  const invoice = useQuery({
    queryKey: ["mine", "invoice", number],
    queryFn: ({ signal }) => api<InvoiceView>(`/api/user/bookings/${encodeURIComponent(number)}/invoice`, { signal }),
    enabled: Boolean(guest),
    meta: { keep: true },
  });
  const unpaid = invoice.error instanceof ApiError && invoice.error.code === "NOT_PAID";
  return (
    <Page title={invoice.data ? titleOf(invoice.data) : "Invoice"} onBack={goBack({ pathname: "/booked/[number]", params: { number } })}>
      {invoice.data ? (
        <Invoice view={invoice.data} />
      ) : guest === null || unpaid ? (
        <Notice title={unpaid ? "No invoice yet." : "Sign in to see this invoice."} text={unpaid ? "It’s here as soon as your payment is in." : "Use the email you booked with."}>
          {unpaid ? null : <Button label="Sign in" onPress={() => withGuest("trips")} />}
        </Notice>
      ) : invoice.isError ? (
        <Trouble title="We couldn’t load the invoice." text={explain(invoice.error)} onRetry={() => void invoice.refetch()} busy={invoice.isFetching} />
      ) : (
        <View style={styles.body} accessible accessibilityRole="progressbar" accessibilityLabel="Loading the invoice">
          <Ghost style={{ height: 24, width: "56%" }} />
          <Ghost style={{ height: 120 }} />
          <Ghost style={{ height: 160 }} />
        </View>
      )}
    </Page>
  );
}

function Invoice({ view }: { view: InvoiceView }) {
  const { bottom } = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const { invoice: v, provisional } = view;
  const share = async () => {
    setBusy(true);
    haptic.tick();
    try {
      await send(view);
    } catch (e) {
      report(e, { where: "invoice" });
      toast("We couldn’t make the PDF. Try once more.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, { paddingBottom: space.xl }]}>
        <View>
          <Txt as="strong">{provisional ? v.bookingNumber : v.number}</Txt>
          <Txt as="small" tone="muted">
            {onDay(v.issuedAt)}, for booking {v.bookingNumber}
          </Txt>
        </View>
        <View>
          {v.lines.map((l, i) => (
            <View key={i} style={styles.line} accessible>
              <Txt as="strong">{l.description}</Txt>
              <Txt as="small" tone="muted">
                {l.detail}
              </Txt>
              <View style={styles.pair}>
                <Txt as="small" tone="soft" style={styles.fill}>
                  {l.quantity} × {exact(l.rate)}
                  {v.tax && l.sac ? `, SAC ${l.sac}` : ""}
                </Txt>
                <Txt as="label">{exact(l.amount)}</Txt>
              </View>
            </View>
          ))}
          <View style={styles.sums}>
            {sums(view).map((s) => (
              <View key={s.label} style={styles.pair} accessible accessibilityLabel={`${s.label}: ${s.value}`}>
                <Txt as={s.strong ? "row" : "body"} tone={s.strong ? "ink" : "soft"} style={styles.fill}>
                  {s.label}
                </Txt>
                <Txt as={s.strong ? "row" : "strong"}>{s.value}</Txt>
              </View>
            ))}
            <Txt as="small" tone="muted">
              {v.totalInWords}
            </Txt>
          </View>
        </View>
        <Party heading="Billed to" party={v.buyer} />
        <Party heading="From" party={v.seller} />
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: Math.max(bottom, space.m) }]}>
        <Button label="Share as PDF" busyLabel="Making the PDF" busy={busy} onPress={() => void share()} />
      </View>
    </>
  );
}

function Party({ heading, party }: { heading: string; party: InvoiceParty }) {
  return (
    <View>
      <Txt as="small" tone="muted">
        {heading}
      </Txt>
      <Txt as="strong">{party.name}</Txt>
      {partyLines(party).map((l) => (
        <Txt key={l} as="small" tone="soft">
          {l}
        </Txt>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.gutter, gap: space.xl },
  line: { paddingVertical: space.m, gap: 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  pair: { flexDirection: "row", alignItems: "baseline", gap: space.l },
  sums: { paddingTop: space.l, gap: space.s },
  fill: { flex: 1 },
  foot: { paddingHorizontal: space.gutter, paddingTop: space.m, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
});
