/**
 * A drawn passport photo page that fills in as the guest types, with the field
 * they're on lit up, so they can see where each answer is printed on their own
 * passport. Drawn in-house, no illustration library. It mirrors the form, so it
 * is hidden from screen readers (the form fields carry the labels).
 */
import { countryCode, mrzLines } from "@/lib/passports/mrz";

export type PageField =
  | "number"
  | "surname"
  | "givenNames"
  | "nationality"
  | "sex"
  | "dob"
  | "placeOfBirth"
  | "placeOfIssue"
  | "issuedOn"
  | "expiresOn";

export type PageValues = {
  surname: string;
  givenNames: string;
  number: string;
  nationality: string;
  sex: string;
  dob: string;
  placeOfBirth: string;
  placeOfIssue: string;
  issuedOn: string;
  expiresOn: string;
};

/** Where each field sits on the page (x, y of its label; width). */
const SLOTS: Record<PageField, { x: number; y: number; w: number; label: string; hint: string }> = {
  number: { x: 404, y: 58, w: 132, label: "Passport No.", hint: "K1234567" },
  surname: { x: 172, y: 100, w: 364, label: "Surname", hint: "SURNAME" },
  givenNames: { x: 172, y: 138, w: 364, label: "Given name(s)", hint: "GIVEN NAMES" },
  nationality: { x: 172, y: 176, w: 110, label: "Nationality", hint: "INDIAN" },
  sex: { x: 292, y: 176, w: 46, label: "Sex", hint: "F" },
  dob: { x: 348, y: 176, w: 188, label: "Date of birth", hint: "DD/MM/YYYY" },
  placeOfBirth: { x: 172, y: 214, w: 364, label: "Place of birth", hint: "CITY, STATE" },
  placeOfIssue: { x: 172, y: 252, w: 364, label: "Place of issue", hint: "CITY" },
  issuedOn: { x: 172, y: 290, w: 170, label: "Date of issue", hint: "DD/MM/YYYY" },
  expiresOn: { x: 352, y: 290, w: 184, label: "Date of expiry", hint: "DD/MM/YYYY" },
};

const shownDate = (day: string) => (/^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : "");

function valueOf(field: PageField, v: PageValues, maskedNumber?: string): string {
  switch (field) {
    case "number":
      return v.number ? v.number.toUpperCase() : maskedNumber ?? "";
    case "sex":
      // Indian passports print T; most others print X.
      return v.sex === "X" ? (countryCode(v.nationality) === "IND" ? "T" : "X") : v.sex;
    case "dob":
    case "issuedOn":
    case "expiresOn":
      return shownDate(v[field]);
    default:
      return v[field].toUpperCase();
  }
}

const clip = (s: string, w: number) => {
  const max = Math.floor(w / 8.6);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

export function PassportPage({
  values,
  active,
  maskedNumber,
  className = "",
}: {
  values: PageValues;
  active: PageField | null;
  /** Shown in place of the number when one is saved but not typed, like ••••4567. */
  maskedNumber?: string;
  className?: string;
}) {
  const [line1, line2] = mrzLines({ ...values, number: values.number || "" });
  const code = countryCode(values.nationality);
  return (
    <svg viewBox="0 0 560 392" className={`h-auto w-full ${className}`} aria-hidden="true" focusable="false">
      {/* Page */}
      <rect x="1" y="1" width="558" height="390" rx="18" className="fill-paper-0 stroke-paper-line" strokeWidth="2" />
      {/* Fine security lines behind the text: the one texture a real page has */}
      <g className="stroke-paper-line" strokeWidth="1" fill="none" opacity="0.7">
        {[0, 1, 2, 3, 4].map((i) => (
          // Between rows, so they never run through the printing.
          <path key={i} d={`M160 ${124 + i * 38} C 280 ${116 + i * 38}, 380 ${130 + i * 38}, 548 ${121 + i * 38}`} />
        ))}
      </g>

      {/* Header */}
      <text x="24" y="38" className="fill-ink" fontSize="15" fontWeight="700" letterSpacing="3">
        PASSPORT
      </text>
      <text x="172" y="38" className="fill-ink-muted" fontSize="10" letterSpacing="1">
        TYPE P · CODE {code === "<<<" ? "—" : code}
      </text>

      {/* Photo */}
      <rect x="24" y="58" width="128" height="164" rx="10" className="fill-paper-100 stroke-paper-line" strokeWidth="1.5" />
      <circle cx="88" cy="118" r="26" className="fill-paper-line" />
      <path d="M44 214c4-30 22-46 44-46s40 16 44 46" className="fill-paper-line" />
      {/* Signature strip under the photo */}
      <path d="M32 252c10-10 18 6 28-2s14-12 22-2 16 4 22-4 12 2 20 2" fill="none" className="stroke-ink-muted" strokeWidth="1.5" strokeLinecap="round" />
      <text x="24" y="276" className="fill-ink-muted" fontSize="9" letterSpacing="0.6">
        SIGNATURE
      </text>

      {/* Fields */}
      {(Object.keys(SLOTS) as PageField[]).map((field) => {
        const s = SLOTS[field];
        const on = active === field;
        const value = valueOf(field, values, maskedNumber);
        return (
          <g key={field}>
            <rect
              x={s.x - 8}
              y={s.y - 14}
              width={s.w + 8}
              height="36"
              rx="8"
              className={on ? "fill-crimson/10 stroke-crimson" : "fill-transparent stroke-transparent"}
              strokeWidth="1.5"
              style={{ transition: "fill 160ms ease, stroke 160ms ease" }}
            />
            <text x={s.x} y={s.y - 2} fontSize="9" letterSpacing="0.6" className={on ? "fill-crimson" : "fill-ink-muted"}>
              {s.label.toUpperCase()}
            </text>
            <text x={s.x} y={s.y + 15} fontSize="14" fontWeight="600" letterSpacing="0.4" className={value ? "fill-ink" : "fill-ink-muted/50"}>
              {clip(value || s.hint, s.w)}
            </text>
          </g>
        );
      })}

      {/* Machine-readable zone, clipped to the page's rounded corners */}
      <clipPath id="passport-page-edge">
        <rect x="1" y="1" width="558" height="390" rx="18" />
      </clipPath>
      <rect x="1" y="318" width="558" height="72" className="fill-paper-50" clipPath="url(#passport-page-edge)" />
      <path d="M1 318h558" className="stroke-paper-line" strokeWidth="1" />
      <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="14" className="fill-ink-soft">
        <text x="20" y="346" textLength="520" lengthAdjust="spacingAndGlyphs">
          {line1}
        </text>
        <text x="20" y="374" textLength="520" lengthAdjust="spacingAndGlyphs">
          {line2}
        </text>
      </g>
    </svg>
  );
}

/** For empty states: a closed passport with the photo page fanned out behind it. */
export function PassportArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 160" className={className} aria-hidden="true" focusable="false">
      <g transform="rotate(-8 140 84)">
        <rect x="86" y="22" width="104" height="128" rx="12" className="fill-paper-0 stroke-paper-line" strokeWidth="2" />
        <rect x="98" y="38" width="30" height="38" rx="5" className="fill-paper-100" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="136" y={42 + i * 10} width={40 - i * 6} height="4" rx="2" className="fill-paper-line" />
        ))}
        <rect x="98" y="122" width="80" height="4" rx="2" className="fill-paper-line" />
        <rect x="98" y="132" width="80" height="4" rx="2" className="fill-paper-line" />
      </g>
      <g transform="rotate(6 80 84)">
        <rect x="30" y="20" width="100" height="128" rx="12" className="fill-ink" />
        <circle cx="80" cy="72" r="20" fill="none" className="stroke-paper-0" strokeWidth="2" opacity="0.85" />
        <path d="M60 72h40M80 52c-8 6-8 34 0 40c8-6 8-34 0-40Z" fill="none" className="stroke-paper-0" strokeWidth="2" opacity="0.85" />
        <rect x="58" y="110" width="44" height="4" rx="2" className="fill-paper-0" opacity="0.85" />
        <rect x="66" y="120" width="28" height="3" rx="1.5" className="fill-paper-0" opacity="0.5" />
      </g>
    </svg>
  );
}
