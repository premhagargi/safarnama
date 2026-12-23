import { useMutation, useQuery } from "@tanstack/react-query";
import { DEFAULTS, LOOKED_CONSENT, type Kind } from "@/lib/push/rules";
import { api, explain } from "~/lib/api";
import { haptic } from "~/lib/haptics";
import { queryClient } from "~/lib/query";
import { useGuest } from "~/lib/session";
import { toast } from "~/ui/toast";

export type Choices = Record<Kind, boolean>;
const KEY = ["mine", "notify"] as const;

export function useChoices() {
  const guest = useGuest();
  return useQuery({ queryKey: KEY, queryFn: ({ signal }) => api<{ choices: Choices }>("/api/user/push/choices", { signal }).then((r) => r.choices), enabled: Boolean(guest), staleTime: 60_000, meta: { keep: true } });
}
export const choicesNow = (): Choices => queryClient.getQueryData<Choices>(KEY) ?? DEFAULTS;

export const saveChoice = (kind: Kind, on: boolean) =>
  api<{ choices: Choices }>("/api/user/push/choices", { method: "PATCH", body: { [kind]: on, ...(kind === "looked" && on ? { agreed: LOOKED_CONSENT } : {}) } }).then((r) => {
    queryClient.setQueryData(KEY, r.choices);
    return r.choices;
  });

/** The switch moves at once, and goes back with a reason if the site didn't take it. */
export function useSwitch() {
  return useMutation({
    mutationFn: ({ kind, on }: { kind: Kind; on: boolean }) => saveChoice(kind, on),
    onMutate: async ({ kind, on }) => {
      haptic.tick();
      await queryClient.cancelQueries({ queryKey: KEY });
      const before = queryClient.getQueryData<Choices>(KEY);
      queryClient.setQueryData<Choices>(KEY, (now) => ({ ...(now ?? DEFAULTS), [kind]: on }));
      return { was: before?.[kind] ?? DEFAULTS[kind] };
    },
    onError: (e, { kind }, ctx) => {
      haptic.fix();
      // Only this switch: another one may have moved since.
      queryClient.setQueryData<Choices>(KEY, (now) => ({ ...(now ?? DEFAULTS), [kind]: ctx?.was ?? DEFAULTS[kind] }));
      toast(explain(e));
    },
  });
}
