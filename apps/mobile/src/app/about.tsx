import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import { dateSpan } from "@/lib/leave";
import { CardTurn } from "~/features/site/CardTurn";
import { Ledger, LinkArrow, Section, Steps, Ticks } from "~/features/site/kit";
import { PageHead, SitePage } from "~/features/site/SitePage";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { nextOffer } from "~/lib/trips";
import { color, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Txt } from "~/ui/Txt";

const HOW = [
  ["Discover", "Find a trip from your city. Photos, highlights, the price, the next date and the seats left are always there."],
  ["Book", "Choose a date and your city, add travellers and rooming. Seats are held for 15 minutes while you finish."],
  ["Get ready", "Your booking, invoice, documents and questions stay together under Trips."],
  ["Travel", "Reminders and pickup details before you go. A named host checks everyone in and runs the trip."],
  ["Collect", "On the last evening your host hands you a numbered card, signed, with your name on it."],
] as const;

const CARD = [
  ["Format", "63 × 88 mm, the size of a trading card, on around 600 gsm board."],
  ["Foil", "Hot foil on the line and the destination number."],
  ["Emboss", "A destination number you can feel."],
  ["Yours", "Your name, member number, dates and serial, printed for you."],
  ["Signed", "Your host signs it by hand and gives it to you at the last dinner."],
] as const;

const SHOWN = [
  ["Seats available on every date, read from our bookings", "“14 people are looking at this right now”"],
  ["A countdown only when something real is close", "Timers that reset when you reload"],
  ["Reviews from guests who travelled, low ratings too", "Reviews from people who never came"],
  ["Price, what’s in it, pickup and refund terms in one place", "Fees that appear at the last step"],
] as const;

const STANDARD = [
  ["Itineraries", "Routes we’ve worked out in full, small stays, regional food and travel from your city on tours."],
  ["Hosting", "One host with you from the meeting point to the final dinner."],
  ["Destination card", "A foiled and numbered card, handed to you in person at the end of every trip."],
] as const;

export default function AboutScreen() {
  const { data } = useCatalogue();
  const live = useLive();
  const place = DESTINATIONS.find((d) => d.slug === "spiti") ?? DESTINATIONS[0];
  const trip = data?.trips.find((t) => t.destination === place?.slug);
  const next = trip ? nextOffer(trip, "delhi", live) : null;
  return (
    <SitePage title="About us" hero={<PageHead kicker="About One X Destiny" lead="The trip is the product." rest="The rest is service." intro="One X Destiny runs curated tours and vacations from Delhi, Mumbai, Bengaluru, Hyderabad and Kolkata. We’re here to reassure you before the trip, look after it while you’re on it, and give you something to remember it by." />}>
      <Section kicker="How a trip works" lead="Five steps," rest="no surprises." quiet>
        <Steps rows={HOW} />
      </Section>
      <Section deep kicker="The host" lead="One named person," rest="from pickup to the last dinner.">
        <Txt tone="soft">Every tour has a host: someone who knows the place, checks everyone in, keeps time, solves problems and knows when to leave you alone. Their name and number arrive with your pickup reminder.</Txt>
        <Ticks rows={["Checks in every traveller", "Has every dietary need and emergency contact", "Runs the day, and the night", "Hands over your card in person"]} />
      </Section>
      <Section kicker="The card you keep" lead="Every trip ends with" rest="one of these." quiet intro="One card per trip, numbered by destination. You only get it by going.">
        {place ? <CardTurn place={place} trip={trip} tripName="The High Desert" dates={next ? dateSpan(next.departure.start, next.departure.end, false) : "Your dates"} from="Delhi" /> : null}
        <Ledger rows={CARD} />
      </Section>
      <Section deep kicker="Our rules" lead="What you’ll see here," rest="and what you won’t.">
        <View style={styles.rules}>
          {SHOWN.map(([yes, no]) => (
            <View key={yes} style={styles.rule}>
              <View style={styles.line}>
                <Icon name="check" size={20} color={color.ok} />
                <Txt as="strong" style={styles.fill}>
                  {yes}
                </Txt>
              </View>
              <View style={styles.line}>
                <Icon name="close" size={20} color={color.inkMuted} />
                <Txt tone="muted" style={styles.fill}>
                  {no}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      </Section>
      <Section kicker="Our standard" lead="Built with care," rest="from the ground up." quiet>
        <Ledger rows={STANDARD} strong />
        <LinkArrow label="See the tours" onPress={() => router.push("/tours")} />
      </Section>
    </SitePage>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  rules: { gap: space.gutter },
  rule: { gap: space.s, paddingBottom: space.gutter, borderBottomWidth: 1, borderBottomColor: color.paperLine },
  line: { flexDirection: "row", gap: space.m },
});
