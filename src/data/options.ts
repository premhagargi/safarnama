/**
 * Small, serialisable lists for client components (forms, pickers).
 * Server code builds these so the browser never receives full trip data.
 */
import { DESTINATIONS } from "./destinations";
import { TRIPS } from "./trips";

export const enquiryTrips = () => TRIPS.map((t) => ({ slug: t.slug, name: t.name, days: t.days }));
export const enquiryPlaces = () => DESTINATIONS.map((d) => ({ slug: d.slug, city: d.city }));
