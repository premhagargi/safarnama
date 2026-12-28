import { CATEGORIES, PartnerForm } from "~/features/company/PartnerForm";
import { Ledger, Panel, Section, Steps, Ticks } from "~/features/site/kit";
import { PageHead, SitePage } from "~/features/site/SitePage";

const HOW = [
  ["Sign up", "A short form: who you are, what you do, where."],
  ["Review", "The team checks your business and may ask for more detail or a visit."],
  ["Approved", "You become a One X Destiny partner for stays, meals, transport or activities."],
  ["In the itinerary", "We attach you to the trips that fit, and photograph you properly."],
] as const;

export default function PartnersScreen() {
  return (
    <SitePage title="Partner with us" hero={<PageHead kicker="For businesses" lead="Be part of" rest="the itinerary." intro="We build trips around places that are genuinely good at what they do. If that’s you, tell us about your business. We review every application, and approved partners are used in our tours and vacations." />}>
      <Section kicker="Who we work with" lead="Five kinds" rest="of partner." quiet>
        <Ledger rows={CATEGORIES} />
      </Section>
      <Section deep kicker="How it works" lead="Sign up, we review," rest="we build you in.">
        <Steps rows={HOW} />
        <Ticks rows={["We photograph or grade every image ourselves, so you look as good as you are.", "Partners aren’t listed publicly. Guests meet you as part of the trip.", "Guests pay One X Destiny. Commercial terms are agreed with you directly."]} />
      </Section>
      <Section kicker="Partner sign-up" lead="Tell us about" rest="your business." intro="We review every application carefully and reply within seven business days.">
        <Panel>
          <PartnerForm />
        </Panel>
      </Section>
    </SitePage>
  );
}
