/**
 * Starting points for a new newsletter. Each one is real, editable copy in
 * the house voice, not lorem ipsum: the team changes details, not structure.
 */
import { newBlockId, type NewsletterBlock } from "./blocks";

export type TemplateKey = "blank" | "trip-launch" | "journal" | "last-seats";

export type NewsletterTemplate = {
  key: TemplateKey;
  name: string;
  /** One line on when to use it. */
  useFor: string;
  subject: string;
  preheader: string;
  blocks: () => NewsletterBlock[];
};

const id = newBlockId;

export const TEMPLATES: NewsletterTemplate[] = [
  {
    key: "blank",
    name: "Blank",
    useFor: "Start from nothing",
    subject: "",
    preheader: "",
    blocks: () => [],
  },
  {
    key: "trip-launch",
    name: "New trip",
    useFor: "Announce a departure that just opened",
    subject: "Spiti, taken slowly: seats are open",
    preheader: "Eight nights above three thousand metres, with time to acclimatise.",
    blocks: () => [
      { id: id(), type: "heading", text: "Spiti, the way it should be done", size: "large" },
      {
        id: id(),
        type: "text",
        text: "Hi {{first_name}},\n\nMost Spiti trips climb too fast and spend the best days in a car. Ours gains height in stages, so the walking days are days you can enjoy.\n\nSeats for the next departure are open now.",
      },
      { id: id(), type: "trip", slug: "spiti-high-desert-circuit", note: "" },
      { id: id(), type: "text", text: "Questions before you book? Reply to this email and a curator will answer." },
    ],
  },
  {
    key: "journal",
    name: "Monthly letter",
    useFor: "A story, two trips and a note from the team",
    subject: "A letter from the road",
    preheader: "What we saw this month, and where we're going next.",
    blocks: () => [
      { id: id(), type: "heading", text: "A letter from the road", size: "large" },
      {
        id: id(),
        type: "text",
        text: "Hi {{first_name}},\n\nThis month a curator spent four days in Kutch with the block printers of Ajrakhpur. Here is what we learned, and two trips we think you'll like.",
      },
      { id: id(), type: "divider" },
      { id: id(), type: "heading", text: "Where we're going next", size: "small" },
      { id: id(), type: "trip", slug: "rann-salt-and-craft", note: "" },
      { id: id(), type: "trip", slug: "varanasi-river-and-ritual", note: "" },
      { id: id(), type: "divider" },
      { id: id(), type: "text", text: "See you out there,\nThe ONE X DESTINY team" },
    ],
  },
  {
    key: "last-seats",
    name: "Last seats",
    useFor: "A short nudge for a departure that is nearly full",
    subject: "A few seats left for Jaisalmer",
    preheader: "Desert nights, a camp under the stars, and a small group.",
    blocks: () => [
      { id: id(), type: "heading", text: "A few seats left for Jaisalmer", size: "large" },
      {
        id: id(),
        type: "text",
        text: "Hi {{first_name}},\n\nThe next Jaisalmer departure is nearly full. If you've been thinking about it, now is the time.",
      },
      { id: id(), type: "trip", slug: "jaisalmer-desert-nights", note: "" },
      { id: id(), type: "button", label: "Hold my seat", href: "https://onexdestiny.com/tours/jaisalmer-desert-nights/", tone: "solid", align: "left" },
    ],
  },
];

export function templateByKey(key: string | undefined): NewsletterTemplate {
  return TEMPLATES.find((t) => t.key === key) ?? TEMPLATES[0];
}
