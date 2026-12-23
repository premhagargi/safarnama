/**
 * Visa rules for Indian passport holders on our trips abroad. Safe to import in
 * the browser. Checked on CHECKED_ON against the sources in docs/VISAS.md; rules
 * change, so every guest-facing line carries that date and the official link.
 *
 * route
 *   NONE   No visa. The guest fills the country's free arrival card before landing.
 *   TEAM   We apply through an accredited partner. The guest sends their passport
 *          (already collected) and a photo; we upload the approved visa.
 *   GUEST  The guest applies on the official site and uploads the approved visa,
 *          which we check.
 * Who applies (TEAM or GUEST) is a business choice, set here per country.
 */
export const CHECKED_ON = "2026-12-23";

export type VisaRoute = "NONE" | "TEAM" | "GUEST";
export type Official = { label: string; url: string };

export type VisaRule = {
  country: string;
  /** Short code for the stamp, as people know it (UAE, not ARE). */
  code: string;
  route: VisaRoute;
  /** One line for the guest, in plain words. */
  summary: string;
  /** What the guest does, in order. */
  steps: string[];
  /** The visa or arrival card should be done this many days before departure. */
  doneDaysBefore: number;
  official: Official[];
};

const TDAC: Official = { label: "Thailand Digital Arrival Card", url: "https://tdac.immigration.go.th" };
const MDAC: Official = { label: "Malaysia Digital Arrival Card", url: "https://imigresen-online.imi.gov.my/mdac/main" };
const MY_EVISA: Official = { label: "Malaysia eVISA (MyVISA)", url: "https://malaysiavisa.imi.gov.my" };
const SGAC: Official = { label: "SG Arrival Card (ICA)", url: "https://eservices.ica.gov.sg/sgarrivalcard" };
const ICA: Official = { label: "Immigration & Checkpoints Authority, Singapore", url: "https://www.ica.gov.sg" };
const VN_EVISA: Official = { label: "Vietnam e-visa portal", url: "https://evisa.gov.vn" };
const GDRFA: Official = { label: "GDRFA Dubai", url: "https://www.gdrfad.gov.ae" };

/** Malaysia's visa-free entry for Indians ends on 31 Dec 2026; from 1 Jan 2027 an eVISA is needed. */
const MALAYSIA_VISA_FREE_UNTIL = "2026-12-31";

export function visaRuleFor(destination: string, tripStart: string): VisaRule | null {
  switch (destination) {
    case "thailand":
      return {
        country: "Thailand",
        code: "THA",
        route: "NONE",
        summary: "No visa needed for Indian passports: tourists get 30 days visa-free.",
        steps: ["Fill the Thailand Digital Arrival Card online in the 3 days before you land. It's free.", "Carry proof of funds and your return ticket, in case immigration asks."],
        doneDaysBefore: 3,
        official: [TDAC],
      };
    case "malaysia":
      return tripStart <= MALAYSIA_VISA_FREE_UNTIL
        ? {
            country: "Malaysia",
        code: "MYS",
            route: "NONE",
            summary: "No visa needed for Indian passports for trips until 31 Dec 2026: 30 days visa-free.",
            steps: ["Fill the Malaysia Digital Arrival Card online in the 3 days before you land. It's free."],
            doneDaysBefore: 3,
            official: [MDAC],
          }
        : {
            country: "Malaysia",
        code: "MYS",
            route: "GUEST",
            summary: "From 1 Jan 2027, Indian passports need a Malaysia eVISA before travel.",
            steps: [
              "Apply for the eVISA on the official MyVISA site, at least 3 weeks before you leave.",
              "Upload the approved eVISA here, so we can check it matches your passport.",
              "Fill the Malaysia Digital Arrival Card in the 3 days before you land.",
            ],
            doneDaysBefore: 21,
            official: [MY_EVISA, MDAC],
          };
    case "singapore":
      return {
        country: "Singapore",
        code: "SGP",
        route: "TEAM",
        summary: "Indian passports need a Singapore visa, applied for through an authorised agent. We arrange it.",
        steps: [
          "Send your passport and a recent photo here: white background, face fully visible.",
          "We apply through our authorised partner and upload your e-visa here once it's approved.",
          "Fill the SG Arrival Card online in the 3 days before you land. It's free.",
        ],
        doneDaysBefore: 21,
        official: [ICA, SGAC],
      };
    case "vietnam":
      return {
        country: "Vietnam",
        code: "VNM",
        route: "GUEST",
        summary: "Indian passports need a Vietnam e-visa, applied for online before travel.",
        steps: [
          "Apply on the official e-visa portal at least 3 weeks before you leave. Avoid look-alike sites that charge more.",
          "Upload the approved e-visa here, so we can check it matches your passport and dates.",
        ],
        doneDaysBefore: 21,
        official: [VN_EVISA],
      };
    case "dubai":
      return {
        country: "United Arab Emirates",
        code: "UAE",
        route: "TEAM",
        summary: "Indian passports need a UAE tourist visa before travel. We arrange it.",
        steps: [
          "Send your passport and a recent photo here: white background, face fully visible.",
          "We apply through our accredited partner and upload your e-visa here once it's approved.",
        ],
        doneDaysBefore: 21,
        official: [GDRFA],
      };
    default:
      return null;
  }
}

export type VisaStatus = "NOT_STARTED" | "SUBMITTED" | "APPLIED" | "APPROVED" | "REJECTED";

/** Words for a traveller's visa, for the guest. */
export function visaStatusText(route: VisaRoute, status: VisaStatus): string {
  if (route === "TEAM") {
    return {
      NOT_STARTED: "We need a photo to apply",
      SUBMITTED: "Photo received. We'll apply soon",
      APPLIED: "We've applied. Usually a few working days",
      APPROVED: "Visa approved",
      REJECTED: "Needs your attention",
    }[status];
  }
  return {
    NOT_STARTED: "Not uploaded yet",
    SUBMITTED: "Received. We're checking it",
    APPLIED: "Received. We're checking it",
    APPROVED: "Checked and ready",
    REJECTED: "Needs sending again",
  }[status];
}

/** The date the visa should be done by, as YYYY-MM-DD. */
export function visaDoneBy(rule: VisaRule, tripStart: string): string {
  const d = new Date(`${tripStart}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - rule.doneDaysBefore);
  return d.toISOString().slice(0, 10);
}
