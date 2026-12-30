/**
 * Local emergency numbers for each destination, shown to guests close to and
 * during a trip. Checked Dec 30 2026 against government pages where they exist:
 * UAE u.ae, Thailand thailand.go.th; the rest against a Sept 2026 regional list.
 * Re-check before each season; numbers change (Vietnam is merging into 113).
 */
export type EmergencyLine = { label: string; number: string };

const INDIA: EmergencyLine[] = [{ label: "Police, ambulance and fire", number: "112" }];

const ABROAD: Record<string, { country: string; lines: EmergencyLine[] }> = {
  thailand: {
    country: "Thailand",
    lines: [
      { label: "Tourist police, English spoken", number: "1155" },
      { label: "Police", number: "191" },
      { label: "Ambulance", number: "1669" },
    ],
  },
  dubai: {
    country: "the UAE",
    lines: [
      { label: "Police", number: "999" },
      { label: "Ambulance", number: "998" },
      { label: "Fire", number: "997" },
    ],
  },
  malaysia: { country: "Malaysia", lines: [{ label: "Police, ambulance and fire", number: "999" }] },
  singapore: {
    country: "Singapore",
    lines: [
      { label: "Police", number: "999" },
      { label: "Ambulance and fire", number: "995" },
    ],
  },
  vietnam: {
    country: "Vietnam",
    lines: [
      { label: "Police", number: "113" },
      { label: "Ambulance", number: "115" },
      { label: "Fire", number: "114" },
    ],
  },
};

/** Where the trip happens and the numbers to call there. */
export function emergencyFor(destination: string): { country: string; lines: EmergencyLine[]; abroad: boolean } {
  const abroad = ABROAD[destination];
  return abroad ? { ...abroad, abroad: true } : { country: "India", lines: INDIA, abroad: false };
}
