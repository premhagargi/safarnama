import { LaunchHero } from "@/components/campaign/LaunchHero";
import { DestinationTeaser } from "@/components/campaign/DestinationTeaser";
import { CampaignManifesto } from "@/components/campaign/CampaignManifesto";
import { PrivilegeLedger } from "@/components/campaign/PrivilegeLedger";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { CAMPAIGN_CONFIG } from "@/lib/campaign";

export const metadata = pageMetadata({
  title: `${SITE.name} — ${CAMPAIGN_CONFIG.headline}`,
  description: `${CAMPAIGN_CONFIG.supportingStatement} ${CAMPAIGN_CONFIG.priorityListMessage}`,
  path: "/",
  absoluteTitle: true,
});

/**
 * ONEX DESTINY — Exclusive Launch Campaign Homepage
 *
 * Current Phase: Main branch temporary launch announcement.
 * Displays exclusively a single, premium, art-directed launch announcement
 * designed to build anticipation, communicate exclusivity, and invite
 * visitors to join the priority list via the dedicated QR invitation.
 *
 * All public navigation to package catalogues, booking engines, and
 * secondary pages is intentionally omitted for this campaign phase.
 */
export default function LaunchHomePage() {
  return (
    <>
      {/* Hero Announcement Centerpiece */}
      <LaunchHero />

      {/* Chapter I: Editorial Campaign Manifesto */}
      <CampaignManifesto />

      {/* Chapter II: The 7 Inaugural Horizons */}
      <DestinationTeaser />

      {/* Chapter III: Founding Privileges & Dedicated Luxury QR Frame */}
      <PrivilegeLedger />
    </>
  );
}
