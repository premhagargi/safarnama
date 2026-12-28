import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { realName } from "~/features/account/profile";
import { useBarRoom } from "~/features/bar/room";
import { placeOf, useBookings, viewOf } from "~/features/booked/bookings";
import { Deck } from "~/features/club/Deck";
import { invitedStore } from "~/features/club/invited";
import { MemberCard } from "~/features/club/MemberCard";
import { ASKED, headline, LEVELS, MEMBER_AT, NAMES, PATRON_AT, PERKS, standingFor } from "~/features/club/standing";
import { Ticks } from "~/features/site/kit";
import { withGuest } from "~/features/signin/ask";
import { goBack } from "~/lib/back";
import { useCatalogue } from "~/lib/catalogue";
import { useGuest } from "~/lib/session";
import { monthName, splitName } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Fold } from "~/ui/Fold";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { RowLink } from "~/ui/RowLink";
import { Ghost } from "~/ui/States";
import { Txt } from "~/ui/Txt";

const STOPS = [
  { at: 0, name: "Explorer", text: "Before your first trip" },
  { at: MEMBER_AT, name: "Member", text: "After one trip, or by invitation" },
  { at: PATRON_AT, name: "Founding Patron", text: "After three trips, or by invitation" },
];

export function ClubPage({ inBar = false }: { inBar?: boolean }) {
  const room = useBarRoom();
  const { bottom } = useSafeAreaInsets();
  const guest = useGuest();
  const bookings = useBookings();
  const { data } = useCatalogue();
  const invited = invitedStore.useValue();

  // Never "Explorer" to a member just because their trips didn't load.
  const known = guest === null || bookings.data !== undefined;
  const done = (bookings.data ?? []).filter((b) => viewOf(b, data?.trips, null).stage === "done");
  const finished = done.length;
  const been = new Map(
    done.map((b) => {
      const { trip, departure } = placeOf(b, data?.trips);
      const month = departure ? `${monthName(departure.start.slice(0, 7)).slice(0, 3)} ${departure.start.slice(0, 4)}` : "Done";
      return [splitName(trip?.name ?? b.package?.name.split(" · ")[0] ?? "").place, month] as const;
    })
  );
  const standing = standingFor(finished);
  const words = known ? headline(finished) : { title: "We couldn’t check your trips.", text: "Where you stand shows here once they load." };
  const waiting = !known && !bookings.isError;
  const name = (guest && (realName(guest.name, guest.email) ?? bookings.data?.[0]?.leadName)) || "Your name";

  return (
    <Page title="The Club" onBack={inBar ? undefined : goBack("/account")}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: inBar ? room : bottom + space.xl }}>
        <View style={styles.top}>
          <MemberCard name={name} standing={known ? NAMES[standing] : " "} />
          {waiting ? (
            <View style={styles.say} accessible accessibilityRole="progressbar" accessibilityLabel="Checking your trips">
              <Ghost style={[styles.ghost, { height: 30, width: "80%" }]} />
              <Ghost style={[styles.ghost, { height: 20, width: "60%" }]} />
            </View>
          ) : (
            <View style={styles.say}>
              <Txt as="title" accessibilityRole="header">
                {words.title}
              </Txt>
              <Txt tone="soft">{words.text}</Txt>
            </View>
          )}
          {waiting ? (
            <Ghost style={[styles.ghost, { height: 48, borderRadius: 24 }]} />
          ) : !known ? (
            <Button label="Try again" busyLabel="Checking" busy={bookings.isFetching} onPress={() => void bookings.refetch()} />
          ) : standing === "explorer" ? (
            invited ? (
              <View style={styles.asked} accessible>
                <Icon name="check" size={20} color={color.ok} stroke={2.4} />
                <Txt as="label" style={styles.ok}>
                  You asked for an invitation. We’ll get back to you.
                </Txt>
              </View>
            ) : (
              <Button label="Ask for an invitation" onPress={() => withGuest("club", () => router.push("/invite"))} />
            )
          ) : null}
        </View>

        <View style={styles.part}>
          <Txt as="title" accessibilityRole="header">
            It grows as you travel
          </Txt>
          <View>
            {STOPS.map((s, i) => {
              const reached = known && finished >= s.at;
              return (
                <View key={s.name} style={styles.stop} accessible accessibilityLabel={`${s.name}. ${s.text}. ${known && NAMES[standing] === s.name ? "You are here" : reached ? "Done" : "Ahead"}`}>
                  <View style={styles.rail}>
                    <View style={[styles.dot, reached && styles.dotOn]}>{reached ? <Icon name="check" size={14} color={color.cream} stroke={2.8} /> : null}</View>
                    {i < STOPS.length - 1 ? <View style={[styles.line, known && finished >= (STOPS[i + 1]?.at ?? 0) && styles.lineOn]} /> : null}
                  </View>
                  <View style={styles.stopWords}>
                    <Txt as="strong">{s.name}</Txt>
                    <Txt as="small" tone="muted">
                      {s.text}
                    </Txt>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {data && known ? (
          <View style={styles.wide}>
            <View style={styles.inset}>
              <Txt as="title" accessibilityRole="header">
                Your cards
              </Txt>
              <Txt tone="muted">{finished > 0 ? "One for each place you’ve finished with us." : "Your host hands you one at the end of every trip, and it shows up here too."}</Txt>
            </View>
            <Deck trips={data.trips} been={been} />
          </View>
        ) : null}

        <View style={styles.part}>
          <Txt as="title" accessibilityRole="header">
            What members get
          </Txt>
          {PERKS.map((p) => (
            <View key={p.id} accessible style={styles.perk}>
              <Txt as="strong">{p.title}</Txt>
              <Txt tone="muted">{p.summary}</Txt>
            </View>
          ))}
        </View>

        <View style={styles.part}>
          <Txt as="title" accessibilityRole="header">
            What each level brings
          </Txt>
          <View>
            {LEVELS.map((l) => (
              <Fold key={l.id} title={l.name} note={l.how} startOpen={known && l.id === standing}>
                <Ticks rows={l.gets} />
              </Fold>
            ))}
          </View>
        </View>

        <View style={styles.part}>
          <Txt as="title" accessibilityRole="header">
            Before you ask
          </Txt>
          <View>
            {ASKED.map((f) => (
              <Fold key={f.q} title={f.q}>
                <Txt tone="soft">{f.a}</Txt>
              </Fold>
            ))}
          </View>
          <RowLink icon="search" title="Travelled with us before?" detail="Find your membership with the number you booked with" onPress={() => router.push("/member")} />
        </View>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  top: { marginHorizontal: space.m, marginTop: space.s, padding: space.gutter, gap: space.gutter, borderRadius: radius.sheet, backgroundColor: color.honey },
  say: { gap: space.xs },
  ghost: { backgroundColor: "rgba(39, 38, 45, 0.09)" },
  asked: { flexDirection: "row", gap: space.s, alignItems: "center", minHeight: 48 },
  ok: { color: color.ok, flex: 1 },
  part: { paddingHorizontal: space.gutter, paddingTop: 30, gap: space.l },
  wide: { paddingTop: 24, gap: space.l },
  inset: { paddingHorizontal: space.gutter, gap: space.xs },
  stop: { flexDirection: "row", gap: space.m },
  rail: { width: 24, alignItems: "center" },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2.5, borderColor: color.line, alignItems: "center", justifyContent: "center" },
  dotOn: { backgroundColor: color.ok, borderColor: color.ok },
  line: { flex: 1, width: 2, borderRadius: 1, minHeight: 18, marginVertical: 4, backgroundColor: color.line },
  lineOn: { backgroundColor: color.ok },
  stopWords: { flex: 1, paddingBottom: space.gutter },
  perk: { gap: 2 },
});
