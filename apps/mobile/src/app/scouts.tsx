import { StyleSheet, View } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import { ScoutForm } from "~/features/company/ScoutForm";
import { Ledger, Panel, PaperPill, Section, Steps } from "~/features/site/kit";
import { PageHead, SitePage } from "~/features/site/SitePage";
import { openPage } from "~/lib/openPage";
import { color, space } from "~/theme/tokens";
import { Fold } from "~/ui/Fold";
import { Txt } from "~/ui/Txt";

const HOW = [
  ["Share", "Send your link or show your QR code, for One X Destiny in general or for one trip."],
  ["They look", "If they save their details, they’re your lead for 30 days, on any device."],
  ["They book", "On One X Destiny. You’re credited automatically when their payment is verified."],
  ["They travel", "When they complete the trip, your points become final."],
] as const;
const TRAIL = [
  ["Check in", "Sign in with what the team sends you."],
  ["Choose a trail", "Pick the trips you believe in."],
  ["Find your voice", "A short quiz on how you’d tell a friend."],
  ["Know the rules", "The six below, in plain words."],
  ["Take the pledge", "Then your link and QR code go live."],
] as const;
const RULES = [
  ["Fair credit", "Each booking credits one Scout, by a fixed order: a code typed at checkout, then your link, then who brought the lead. Never your own booking."],
  ["Real results only", "Points come from paid seats, and more when travellers complete the trip. Clicks and messages score nothing. Refunds take points back."],
  ["A board that motivates", "You see the top 10, your own row, and the gap to the person above you."],
  ["Travel, not cash", "Enough travelled seats earn a free trip, a Scout Pass. Each season ends with a certificate anyone can verify."],
  ["Privacy", "You see first names of people you brought, never their full details."],
  ["No money through you", "Every booking is paid on One X Destiny. You never collect payment from anyone."],
] as const;
const POINTS = [
  ["Paid seat on a tour", "10 points a seat, credited at payment"],
  ["Paid seat on a vacation", "15 points a seat, credited at payment"],
  ["Traveller completes the trip", "10 more for each traveller"],
  ["Cancelled or refunded", "All points reversed"],
  ["Scout Pass", "At 20 travelled seats in a season"],
] as const;
const FAQ = [
  { q: "Is this paid?", a: "Not in cash. Rewards are travel: enough travelled seats earn a free trip, and every season ends with a certificate. The numbers here are the current proposal and may be tuned before the first season closes." },
  { q: "Who can apply?", a: "College students and recent graduates. We read every application." },
  { q: "Do I need a big following?", a: "No. One honest recommendation to the right friend beats a hundred broadcasts." },
  { q: "Can I collect payment for friends?", a: "Never. Every booking is paid on One X Destiny, which is what keeps both you and your friends safe." },
] as const;
const LEAN = ["-9deg", "6deg", "-5deg", "8deg", "-7deg", "4deg"] as const;

export default function ScoutsScreen() {
  return (
    <SitePage
      title="Scouts"
      hero={
        <PageHead kicker="For college students" lead="Share trips you believe in." rest="Earn trips of your own." intro="Scouts help people find the right trip. You get a personal link and QR code. When someone you sent books and travels, you earn points toward free trips and a certificate.">
          <View style={styles.stamps} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {DESTINATIONS.slice(0, 6).map((d, i) => (
              <View key={d.slug} style={[styles.stamp, i % 2 === 1 && styles.stampOn, { transform: [{ rotate: LEAN[i] ?? "0deg" }] }]}>
                <Txt as="heading" tone="action" maxFontSizeMultiplier={1.1}>
                  {d.number}
                </Txt>
                <Txt as="tab" tone="action" maxFontSizeMultiplier={1.1}>
                  {d.city.split(" ")[0]}
                </Txt>
              </View>
            ))}
          </View>
          <View style={styles.enter}>
            {/* A Scout's own trail signs in on the site, in a way this app's sign-in doesn't share. */}
            <PaperPill label="I’m a Scout: open my trail" onPress={() => void openPage("scouts/enter")} />
          </View>
        </PageHead>
      }
    >
      <Section kicker="How it works" lead="Four steps," rest="all automatic." quiet>
        <Steps rows={HOW} />
      </Section>
      <Section deep kicker="How you start" lead="Not a form." rest="A passport.">
        <Steps rows={TRAIL} />
      </Section>
      <Section kicker="The rules" lead="Six rules," rest="stated plainly." quiet>
        <Ledger rows={RULES} />
      </Section>
      <Section kicker="Points" lead="What a seat" rest="is worth." intro="These are the proposed values and may be tuned before the first season closes.">
        <Ledger rows={POINTS} strong />
      </Section>
      <Section deep kicker="Apply" lead="Tell us a little" rest="about you.">
        <Panel>
          <ScoutForm />
        </Panel>
      </Section>
      <Section lead="Questions," rest="answered." quiet>
        <View>
          {FAQ.map((f) => (
            <Fold key={f.q} title={f.q} plus>
              <Txt tone="soft">{f.a}</Txt>
            </Fold>
          ))}
        </View>
      </Section>
    </SitePage>
  );
}

const styles = StyleSheet.create({
  stamps: { flexDirection: "row", flexWrap: "wrap", gap: space.l, justifyContent: "center", paddingVertical: space.l },
  stamp: { width: 92, height: 92, borderRadius: 46, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#e3a9b4", alignItems: "center", justifyContent: "center" },
  stampOn: { borderStyle: "solid", borderColor: color.action, backgroundColor: "#fdf0ec" },
  enter: { alignItems: "center" },
});
