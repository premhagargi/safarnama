import { useQuery } from "@tanstack/react-query";
import { api } from "~/lib/api";
import { queryClient } from "~/lib/query";
import { updateGuest, useGuest } from "~/lib/session";

export interface Profile {
  name: string | null;
  email: string;
  phone: string | null;
  originCity: string | null;
  companyName: string | null;
  gstin: string | null;
}

/** A new account is named after its email until the guest says otherwise. That isn't a name. */
export const realName = (name: string | null, email: string) => (name && name !== email.split("@")[0] ? name : null);

export function useProfile() {
  const guest = useGuest();
  return useQuery({ queryKey: ["mine", "profile"], queryFn: ({ signal }) => api<{ user: Profile }>("/api/user/profile", { signal }).then((r) => ({ ...r.user, name: realName(r.user.name, r.user.email) })), enabled: Boolean(guest), meta: { keep: true } });
}

export async function saveProfile(change: Partial<Pick<Profile, "name" | "originCity" | "companyName" | "gstin">>) {
  const { user } = await api<{ user: Profile }>("/api/user/profile", { method: "PATCH", body: change });
  queryClient.setQueryData(["mine", "profile"], user);
  if (change.name !== undefined) await updateGuest({ name: user.name });
}

export const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
