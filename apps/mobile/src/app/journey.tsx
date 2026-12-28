import { router } from "expo-router";
import { StyleSheet } from "react-native";
import { MILESTONES } from "@/data/journey";
import { Ledger, LinkArrow, Section, SitePhoto, Steps } from "~/features/site/kit";
import { PageHead, SitePage } from "~/features/site/SitePage";
import { Txt } from "~/ui/Txt";

const STEPS = [
  ["Find your trip", "See the dates, the starting price and the seats still free, from your own city."],
  ["Book your seat", "Pick a departure, add your travellers and pay for the trip."],
  ["Get ready", "We keep your booking, invoice and support questions together in your account."],
  ["Travel hosted", "On every tour, one named host is with you from the first day to the last."],
  ["Keep the card", "A numbered destination card marks the journey you finished."],
] as const;
const PROMISES = [
  ["Fixed dates", "Every trip shows its date and group size up front."],
  ["Small groups", "Tours run with 20 people at most. Vacations are just your group."],
  ["Honest pricing", "The price on the page is the price. No fake countdowns."],
  ["Earned membership", "The Club opens with your first completed trip. It is never sold."],
] as const;

export default function JourneyScreen() {
  return (
    <SitePage title="Our journey" hero={<PageHead kicker="Our journey" lead="Places worth" rest="keeping." intro="One X Destiny is a travel club built around real trips: small groups, fixed dates and a host who knows the place." photo="/media/home/first-light-friends-sm.webp" />}>
      {MILESTONES.length > 0 ? (
        <Section lead="How we" rest="got here." quiet>
          <Ledger rows={MILESTONES.map((m) => [`${m.when}. ${m.title}`, m.line] as const)} />
        </Section>
      ) : null}
      <Section kicker="How it works" lead="From first look" rest="to last evening." quiet>
        <Steps rows={STEPS} />
      </Section>
      <Section deep lead="What we" rest="hold to.">
        <SitePhoto path="/media/home/the-table-sm.webp" alt="Friends around a long table at dinner" style={styles.photo} />
        <Ledger rows={PROMISES} />
      </Section>
      <Section>
        <Txt as="title">Your journey starts with one trip.</Txt>
        <LinkArrow label="See upcoming trips" onPress={() => router.push("/tours")} />
      </Section>
    </SitePage>
  );
}

const styles = StyleSheet.create({ photo: { height: 220, borderRadius: 20 } });
