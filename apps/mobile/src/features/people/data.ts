import { useQuery } from "@tanstack/react-query";
import type { PassportView } from "@/lib/passports/rules";
import { api, ApiError } from "~/lib/api";
import { fromIso } from "~/lib/dates";
import { queryClient } from "~/lib/query";
import { useGuest } from "~/lib/session";
import { useSavedPassports } from "../documents/data";

export interface SavedPersonFull {
  id: string;
  fullName: string;
  gender: string | null;
  dateOfBirth: string | null;
  relationship: string | null;
  isLead: boolean;
}
export interface PersonRow extends SavedPersonFull {
  passport: PassportView | null;
  unreadable: boolean;
}

/** People, with the passport each one has saved. Passports may not be switched on yet; the people still show. */
export function usePeople() {
  const guest = useGuest();
  const people = useQuery({
    queryKey: ["mine", "people"],
    queryFn: ({ signal }) => api<{ travellers: SavedPersonFull[] }>("/api/user/travellers", { signal }),
    enabled: Boolean(guest),
    staleTime: 60_000,
  });
  const passports = useSavedPassports(Boolean(guest));
  const off = passports.error instanceof ApiError && passports.error.code === "NOT_READY";
  const rows: PersonRow[] | undefined = people.data?.travellers.map((t) => {
    const p = passports.data?.find((x) => x.id === t.id);
    return { ...t, passport: p?.passport ?? null, unreadable: p?.unreadable ?? false };
  });
  return { rows, off, error: people.error, busy: people.isFetching || passports.isFetching, waiting: passports.isPending && !off, /** Their passports couldn't be read, so none may be shown as missing. */ passportsError: off || passports.data ? null : passports.error, /** With `throwOnError`, only the people can fail it: passports have their own words on each row. */ refetch: (opts?: { throwOnError: boolean }) => Promise.all([people.refetch(opts), passports.refetch()]) };
}

export const refreshPeople = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["mine", "people"] }), queryClient.invalidateQueries({ queryKey: ["mine", "passports"] })]);

export function passportWords(p: PassportView): { text: string; tone: "ok" | "soon" | "over" } {
  const month = fromIso(p.expiresOn).slice(3);
  if (p.status === "EXPIRED") return { text: `Ending ${p.last4}, expired ${month}`, tone: "over" };
  if (p.status === "RENEW_SOON") return { text: `Ending ${p.last4}, renew soon, ends ${month}`, tone: "soon" };
  return { text: `Ending ${p.last4}, good until ${month}`, tone: "ok" };
}
