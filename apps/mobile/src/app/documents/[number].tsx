import { useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KEEP_DAYS_AFTER_TRIP } from "@/lib/documents/rules";
import { CHECKED_ON, visaDoneBy, visaRuleFor, visaStatusText, type VisaRule } from "@/lib/visas/rules";
import { shortDay } from "@/lib/trip-stage";
import { namesOf, placeOf, useBookings, useDocs, type Booking } from "~/features/booked/bookings";
import { DOC_WORDS, type Papers } from "~/features/documents/data";
import { openVisa } from "~/features/documents/openVisa";
import { withGuest } from "~/features/signin/ask";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { call } from "~/lib/call";
import { indiaToday } from "~/lib/dates";
import { useCatalogue } from "~/lib/catalogue";
import { useGuest } from "~/lib/session";
import { splitName } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

export default function DocumentsScreen() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const guest = useGuest();
  const bookings = useBookings();
  const booking = bookings.data?.find((b) => b.bookingNumber === number);
  const papers = useDocs(booking);
  const failed = papers.isError ? papers : bookings.isError ? bookings : null;
  const missing = bookings.isSuccess && !booking;
  return (
    <Page title="Documents" onBack={goBack({ pathname: "/booked/[number]", params: { number } })}>
      {booking && papers.data?.people ? (
        <Documents booking={booking} papers={papers.data} refresh={() => papers.refetch()} />
      ) : guest === null ? (
        <Notice title="Sign in to add documents." text="They open only for the account that booked.">
          <Button label="Sign in" onPress={() => withGuest("trips")} />
        </Notice>
      ) : failed ? (
        <Trouble title="We couldn’t load this." text={`${explain(failed.error)} Anything you sent is safe.`} onRetry={() => void failed.refetch()} busy={failed.isFetching} />
      ) : missing || papers.isSuccess || (booking && booking.status !== "CONFIRMED") ? (
        <Notice title="Nothing to send for this trip." text="If that changes, we’ll email you and it shows up here." />
      ) : (
        <View style={styles.body} accessible accessibilityRole="progressbar" accessibilityLabel="Loading what this trip needs">
          <Ghost style={{ height: 68, width: "88%" }} />
          <Ghost style={{ height: 96, borderRadius: radius.panel }} />
          <Ghost style={{ height: 96, borderRadius: radius.panel }} />
        </View>
      )}
    </Page>
  );
}

function Documents({ booking, papers, refresh }: { booking: Booking; papers: Papers; refresh: () => Promise<unknown> }) {
  const { bottom } = useSafeAreaInsets();
  const client = useQueryClient();
  const { data } = useCatalogue();
  const [pulling, setPulling] = useState(false);
  const { trip, departure } = placeOf(booking, data?.trips);
  const place = splitName(trip?.name ?? booking.package?.name.split(" · ")[0] ?? "this trip").place;
  const names = namesOf(booking);
  const rule = trip && departure && papers.visa ? visaRuleFor(trip.destination, departure.start) : null;
  const state = papers.window?.state ?? "open";
  const paper = papers.passport ? "passport" : "ID";
  const people = papers.people ?? [];
  const owed = (s: string | null) => s === "NONE" || s === "NOT_STARTED" || s === "REJECTED";
  const next = people.findIndex((p) => owed(p.doc) || owed(p.visa));

  const title = state === "done" ? "Everything is in." : state === "expired" ? "This page has closed." : papers.passport ? `Passports${papers.visa ? " and visas" : ""} for ${place}` : `An ID for each of you`;
  const lead =
    state === "done"
      ? "We’re checking it. If something isn’t clear, we’ll ask you for just that."
      : state === "expired"
        ? "To keep passports safe, it stays open for 14 days at a time. Call us and we’ll open it again. What you already sent is safe."
        : `${papers.fromGuest} of ${papers.travellers} done. ${papers.passport ? "One photo of the page with the picture on it, for each of you." : "For the stays and permits. Any ID but Aadhaar."}`;

  return (
    <ScrollView
      contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          colors={[color.action]}
          onRefresh={() => {
            setPulling(true);
            void Promise.all([refresh(), client.invalidateQueries({ queryKey: ["mine", "bookings"] })]).finally(() => setPulling(false));
          }}
        />
      }
    >
      <View style={state === "open" ? null : [styles.panel, { backgroundColor: state === "done" ? color.sage : color.honey }]} accessibilityLiveRegion="polite">
        <Txt as="title" accessibilityRole="header">
          {title}
        </Txt>
        <Txt tone="soft" style={styles.lead}>
          {lead}
        </Txt>
        {state === "expired" ? <Button label="Call us" onPress={() => void call()} style={styles.call} /> : null}
      </View>

      <View>
        {people.map((p, i) => {
          const name = names[i]?.trim() || `Traveller ${i + 1}`;
          const first = name.split(" ")[0] ?? name;
          const canSend = state === "open" && p.doc !== "CHECKED";
          const team = rule?.route === "TEAM";
          const visaOpen = state === "open" && (p.visa === "NOT_STARTED" || p.visa === "REJECTED" || p.visa === "SUBMITTED");
          return (
            <View key={i} style={styles.person}>
              <Txt as="row">{name}</Txt>
              <Row
                main={i === next && owed(p.doc)}
                done={p.doc === "CHECKED"}
                sent={p.doc === "SUBMITTED"}
                title={papers.passport ? "Passport" : "ID"}
                text={p.docNote && p.doc === "REJECTED" ? p.docNote : DOC_WORDS[p.doc]}
                again={p.doc === "REJECTED"}
                action={canSend ? (p.doc === "SUBMITTED" ? "Replace" : "Add") : null}
                label={`${p.doc === "SUBMITTED" ? "Replace" : "Add"} ${first}’s ${paper}`}
                onPress={() => router.push({ pathname: "/document/[number]", params: { number: booking.bookingNumber, t: String(i) } })}
              />
              {p.visa && rule && rule.route !== "NONE" ? (
                <Row
                  main={i === next && !owed(p.doc) && owed(p.visa)}
                  done={p.visa === "APPROVED"}
                  sent={p.visa === "SUBMITTED" || p.visa === "APPLIED"}
                  title={`${rule.country === "United Arab Emirates" ? "UAE" : rule.country} visa`}
                  text={p.visaNote && p.visa === "REJECTED" ? p.visaNote : visaStatusText(rule.route, p.visa).replace("'", "’")}
                  again={p.visa === "REJECTED"}
                  action={p.visa === "APPROVED" ? "Open" : visaOpen ? (p.visa === "SUBMITTED" ? "Replace" : "Add") : null}
                  label={p.visa === "APPROVED" ? `Open ${first}’s visa` : `Add ${first}’s ${team ? "visa photo" : "visa"}`}
                  onPress={() =>
                    p.visa === "APPROVED"
                      ? void openVisa(booking.bookingNumber, i).catch((e) => toast(explain(e)))
                      : router.push({ pathname: "/document/[number]", params: { number: booking.bookingNumber, t: String(i), visa: "1" } })
                  }
                />
              ) : null}
            </View>
          );
        })}
      </View>

      {rule && departure && state !== "done" ? <Rule rule={rule} start={departure.start} /> : null}

      <View style={styles.safe}>
        <Icon name="lock" size={20} color={color.inkSoft} />
        <Txt as="small" tone="soft" style={styles.fill}>
          Locked with encryption, seen only by our team while we arrange your trip, and deleted {KEEP_DAYS_AFTER_TRIP} days after you’re back.
        </Txt>
      </View>
    </ScrollView>
  );
}

function Row({ main = false, title, text, done, sent, again, action, label, onPress }: { /** The one to do next. */ main?: boolean; title: string; text: string; done: boolean; sent: boolean; again: boolean; action: string | null; label: string; onPress: () => void }) {
  const inside = (
    <>
      <View style={[styles.dot, done && styles.dotDone, sent && styles.dotSent, again && styles.dotAgain]}>{done ? <Icon name="check" size={14} color={color.cream} stroke={2.8} /> : null}</View>
      <View style={styles.fill}>
        <Txt as="strong">{title}</Txt>
        <Txt as="small" tone="muted" style={again ? styles.fix : null}>
          {text}
        </Txt>
      </View>
      {action ? (
        <View style={[styles.act, main && styles.actMain]}>
          <Txt as="smallStrong" style={main ? styles.onMain : null}>
            {action}
          </Txt>
        </View>
      ) : null}
    </>
  );
  return action ? (
    <Press onPress={onPress} give={0.985} accessibilityLabel={`${label}. ${text}`} style={styles.row}>
      {inside}
    </Press>
  ) : (
    <View style={styles.row} accessible>
      {inside}
    </View>
  );
}

/** What the country asks for, in our words, with its own page a tap away. */
function Rule({ rule, start }: { rule: VisaRule; start: string }) {
  const by = visaDoneBy(rule, start);
  return (
    <View style={styles.rule}>
      <Txt as="heading" accessibilityRole="header">
        {rule.route === "TEAM" ? "How the visa works" : rule.route === "GUEST" ? "Getting your visa" : "Before you land"}
      </Txt>
      <Txt tone="soft">{rule.summary}</Txt>
      {rule.steps.map((s, i) => (
        <View key={s} style={styles.step} accessible accessibilityLabel={`Step ${i + 1}. ${s}`}>
          <Txt as="strong" tone="muted" style={styles.count}>
            {i + 1}
          </Txt>
          <Txt style={styles.fill}>{s}</Txt>
        </View>
      ))}
      {rule.official.map((o) => (
        <Press key={o.url} onPress={() => void WebBrowser.openBrowserAsync(o.url).catch(() => toast("We couldn’t open that page."))} accessibilityRole="link" style={styles.link}>
          <Txt as="label" tone="action" style={styles.fill}>
            {o.label}
          </Txt>
          <Icon name="external" size={18} color={color.action} />
        </Press>
      ))}
      <Txt as="small" tone="muted">
        {rule.route === "NONE" ? "" : by > indiaToday() ? `Best done by ${shortDay(by)}. ` : "Best done now, as the trip is close. "}We checked these rules on {shortDay(CHECKED_ON)}. They can change, so look at the official page too.
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.gutter, gap: space.xl },
  panel: { padding: space.gutter, borderRadius: radius.panel },
  lead: { marginTop: space.xs },
  call: { marginTop: space.l },
  person: { paddingBottom: space.l },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 68, paddingVertical: space.s },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2.5, borderColor: color.line, alignItems: "center", justifyContent: "center" },
  dotDone: { backgroundColor: color.ok, borderColor: color.ok },
  dotSent: { borderWidth: 7, borderColor: color.inkSoft },
  dotAgain: { borderWidth: 7, borderColor: color.action },
  fill: { flex: 1 },
  fix: { color: color.actionPressed },
  act: { minWidth: 72, height: 40, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  actMain: { backgroundColor: color.action },
  onMain: { color: color.onAction },
  rule: { padding: space.gutter, borderRadius: radius.panel, backgroundColor: color.sky, gap: space.m },
  step: { flexDirection: "row", gap: space.m },
  count: { width: 16 },
  link: { flexDirection: "row", alignItems: "center", minHeight: 48 },
  safe: { flexDirection: "row", gap: space.m },
});
