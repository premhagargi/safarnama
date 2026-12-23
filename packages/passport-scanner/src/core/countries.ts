/**
 * Country and organisation codes found in passport code lines: ISO 3166-1
 * three-letter codes plus the extra ones in ICAO Doc 9303 part 3, section 5.
 * Names come from the phone's own language data where it has them.
 */
const ISO3 =
  "ABW AFG AGO AIA ALA ALB AND ARE ARG ARM ASM ATA ATF ATG AUS AUT AZE BDI BEL BEN BES BFA BGD BGR BHR BHS BIH BLM BLR BLZ BMU BOL BRA BRB BRN BTN BVT BWA CAF CAN CCK CHE CHL CHN CIV CMR COD COG COK COL COM CPV CRI CUB CUW CXR CYM CYP CZE D DJI DMA DNK DOM DZA ECU EGY ERI ESH ESP EST ETH FIN FJI FLK FRA FRO FSM GAB GBR GEO GGY GHA GIB GIN GLP GMB GNB GNQ GRC GRD GRL GTM GUF GUM GUY HKG HMD HND HRV HTI HUN IDN IMN IND IOT IRL IRN IRQ ISL ISR ITA JAM JEY JOR JPN KAZ KEN KGZ KHM KIR KNA KOR KWT LAO LBN LBR LBY LCA LIE LKA LSO LTU LUX LVA MAC MAF MAR MCO MDA MDG MDV MEX MHL MKD MLI MLT MMR MNE MNG MNP MOZ MRT MSR MTQ MUS MWI MYS MYT NAM NCL NER NFK NGA NIC NIU NLD NOR NPL NRU NZL OMN PAK PAN PCN PER PHL PLW PNG POL PRI PRK PRT PRY PSE PYF QAT REU ROU RUS RWA SAU SDN SEN SGP SGS SHN SJM SLB SLE SLV SMR SOM SPM SRB SSD STP SUR SVK SVN SWE SWZ SXM SYC SYR TCA TCD TGO THA TJK TKL TKM TLS TON TTO TUN TUR TUV TWN TZA UGA UKR UMI URY USA UZB VAT VCT VEN VGB VIR VNM VUT WLF WSM YEM ZAF ZMB ZWE";

/** Codes that aren't ISO countries but are printed in real passports. */
const EXTRA: Record<string, string> = {
  D: "German",
  GBD: "British Overseas Territories citizen",
  GBN: "British National (Overseas)",
  GBO: "British Overseas citizen",
  GBP: "British protected person",
  GBS: "British subject",
  EUE: "European Union",
  RKS: "Kosovan",
  UNO: "United Nations",
  UNA: "United Nations agency",
  UNK: "UN Interim Administration, Kosovo",
  XOM: "Sovereign Military Order of Malta",
  XPO: "Interpol",
  XBA: "African Development Bank",
  XIM: "Afreximbank",
  XCC: "Caribbean Community",
  XCE: "Council of Europe",
  XCO: "COMESA",
  XEC: "ECOWAS",
  XDC: "Southern African Development Community",
  XXA: "Stateless",
  XXB: "Refugee (1951 convention)",
  XXC: "Refugee (other)",
  XXX: "Not stated",
};
/** Only for documents marked as specimens. */
export const SPECIMEN = "UTO";

const CODES = new Set([...ISO3.split(" "), ...Object.keys(EXTRA), SPECIMEN]);
export const isCountryCode = (c: string) => CODES.has(c);

/** Words the site already stores for nationality, so a scan and typing give the same value. */
const NATIONALITY: Record<string, string> = {
  IND: "Indian", NPL: "Nepali", BTN: "Bhutanese", LKA: "Sri Lankan", BGD: "Bangladeshi", GBR: "British",
  USA: "American", CAN: "Canadian", AUS: "Australian", ARE: "Emirati", SGP: "Singaporean", MYS: "Malaysian",
  UTO: "Utopian",
};
/** ISO 3 to 2, only where the first two letters aren't the answer. */
const TWO: Record<string, string> = {
  AND: "AD", ARE: "AE", ATG: "AG", AIA: "AI", AGO: "AO", ATA: "AQ", AUT: "AT", ABW: "AW", ALA: "AX", BIH: "BA", BRB: "BB", BGD: "BD", BDI: "BI", BEN: "BJ", BLM: "BL", BRN: "BN", BES: "BQ", BHS: "BS", BLR: "BY", BLZ: "BZ", CCK: "CC", COD: "CD", CAF: "CF", COG: "CG", CHE: "CH", CIV: "CI", COK: "CK", CHL: "CL", CMR: "CM", CHN: "CN", CPV: "CV", CUW: "CW", CXR: "CX", CZE: "CZ", D: "DE", DNK: "DK", DZA: "DZ", EST: "EE", ESH: "EH", FLK: "FK", FSM: "FM", FRO: "FO", GRD: "GD", GUF: "GF", GRL: "GL", GIN: "GN", GLP: "GP", GNQ: "GQ", SGS: "GS", GNB: "GW", GUY: "GY", IRL: "IE", ISR: "IL", IRQ: "IQ", JAM: "JM", JEY: "JE", COM: "KM", PRK: "KP", KOR: "KR", CYM: "KY", KAZ: "KZ", LBN: "LB", LIE: "LI", LKA: "LK", LBR: "LR", LBY: "LY", MAR: "MA", MCO: "MC", MDA: "MD", MNE: "ME", MAF: "MF", MDG: "MG", MHL: "MH", MLI: "ML", MMR: "MM", MNG: "MN", MAC: "MO", MNP: "MP", MTQ: "MQ", MRT: "MR", MSR: "MS", MLT: "MT", MUS: "MU", MDV: "MV", MWI: "MW", MEX: "MX", MYS: "MY", MOZ: "MZ", NAM: "NA", NCL: "NC", NER: "NE", NIC: "NI", NLD: "NL", NOR: "NO", NPL: "NP", PRY: "PY", PYF: "PF", PNG: "PG", PAK: "PK", POL: "PL", SPM: "PM", PCN: "PN", PRT: "PT", PLW: "PW", QAT: "QA", REU: "RE", SRB: "RS", RUS: "RU", SLB: "SB", SYC: "SC", SWE: "SE", SVN: "SI", SVK: "SK", SLV: "SV", SEN: "SN", SUR: "SR", NIU: "NU", WLF: "WF", SWZ: "SZ", TCD: "TD", ATF: "TF", TUR: "TR", TKM: "TM", TUN: "TN", TLS: "TL", TUV: "TV", UKR: "UA", UMI: "UM", URY: "UY", VIR: "VI", VGB: "VG", WSM: "WS", MYT: "YT", RKS: "XK", KNA: "KN", LCA: "LC", LVA: "LV", STP: "ST", SOM: "SO", SMR: "SM", PRI: "PR", PSE: "PS", ISL: "IS", SSD: "SS", SXM: "SX", TGO: "TG", TKL: "TK", TON: "TO", ZAF: "ZA", ZMB: "ZM", ZWE: "ZW", VUT: "VU", SHN: "SH", SJM: "SJ", SLE: "SL", ARM: "AM", ARG: "AR", ASM: "AS", BMU: "BM", MKD: "MK", GAB: "GA", TWN: "TW", TZA: "TZ", GMB: "GM", ERI: "ER", IDN: "ID", KHM: "KH", KIR: "KI", LSO: "LS", LTU: "LT", LUX: "LU", LAO: "LA", IOT: "IO", IMN: "IM", GGY: "GG", GIB: "GI", GHA: "GH", GEO: "GE", GRC: "GR", GTM: "GT", GUM: "GU", HMD: "HM", HND: "HN", HRV: "HR", HTI: "HT", HUN: "HU", HKG: "HK", FIN: "FI", FJI: "FJ", FRA: "FR", ESP: "ES", ETH: "ET", ECU: "EC", EGY: "EG", DJI: "DJ", DMA: "DM", DOM: "DO", CYP: "CY", CUB: "CU", CRI: "CR", COL: "CO", CAN: "CA", BWA: "BW", BVT: "BV", BTN: "BT", BRA: "BR", BOL: "BO", BHR: "BH", BGR: "BG", BFA: "BF", BEL: "BE", AZE: "AZ", AUS: "AU", ALB: "AL", AFG: "AF",
};
const two = (code: string) => TWO[code] ?? code.slice(0, 2);

/** What to show and store. A nationality word where the site has one, otherwise the country's name. */
export function nationalityLabel(code: string, locale = "en"): string {
  if (NATIONALITY[code]) return NATIONALITY[code];
  if (EXTRA[code]) return EXTRA[code];
  try {
    const DN = (Intl as { DisplayNames?: typeof Intl.DisplayNames }).DisplayNames;
    const name = DN ? new DN([locale], { type: "region", fallback: "none" }).of(two(code)) : undefined;
    if (name) return name;
  } catch {
    /* older phones have no region names */
  }
  return code;
}

/**
 * The same word in plain letters, for places that store nationality as A to Z only, such as the site's saved
 * passports: "Türkiye" becomes "Turkiye", "Trinidad & Tobago" becomes "Trinidad and Tobago".
 */
export const plainNationality = (code: string): string =>
  nationalityLabel(code)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and")
    .replace(/[’‘]/g, "'")
    .replace(/\(.*?\)|,.*$/g, "")
    .replace(/[^A-Za-z .'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
export const allCodes = () => [...CODES];
