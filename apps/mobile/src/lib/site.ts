/** Where the site and its API live. Empty in the browser tests, which share one address with the site. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? "https://onexdestiny.vercel.app").replace(/\/$/, "");

/** The team's number, as shown on the site. */
export const PHONE = { display: "+91 93801 52451", dial: "+919380152451" } as const;

/** The office, as the site shows it. */
export const OFFICE = ["Plot No. 34, Subashaya Building, 2nd Floor", "12th Cross, Vidyagiri", "Bagalkot 587102, Karnataka, India"] as const;

/** A page on the site, for what the app doesn't show itself. Site addresses end in a slash. */
export const sitePage = (path: string) => `${SITE_URL}/${path.replace(/^\/|\/$/g, "")}/`;

/** The privacy policy a guest agreed to, kept with what they send. The same as the site's src/lib/policy.ts, which a test checks. */
export const POLICY_VERSION = "2026-12-17";
