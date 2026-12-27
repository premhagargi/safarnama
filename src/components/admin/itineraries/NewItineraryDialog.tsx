"use client";

/** Start an itinerary: from one of the site's trips (days filled in) or from a blank day. */
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toastError } from "@/lib/admin/error-toast";
import { focusFirstError } from "@/lib/admin/ui/focus-first-error";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Field, Input, Select } from "@/components/admin/ui/Field";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { useIntentKey } from "@/lib/use-intent-key";
import { isEmail } from "@/lib/itinerary/days";
import { itineraryApi } from "./api";

type Start = "trip" | "blank";

export function NewItineraryDialog({ open, onClose, inquiryId }: { open: boolean; onClose: () => void; inquiryId?: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const intent = useIntentKey();
  const [start, setStart] = useState<Start>("trip");
  const [trip, setTrip] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const trips = useQuery({ queryKey: crmKeys.itineraryTrips(), queryFn: itineraryApi.trips, enabled: open, staleTime: 5 * 60_000 });
  const chosen = useMemo(() => trips.data?.trips.find((t) => t.slug === trip), [trips.data, trip]);

  const tripError = tried && start === "trip" && !trip ? "Pick a trip, or start blank" : null;
  const emailError = tried && email.trim() && !isEmail(email.trim()) ? "This email doesn't look right" : null;

  const formRef = useRef<HTMLFormElement>(null);
  const create = async () => {
    if (busy) return;
    setTried(true);
    if ((start === "trip" && !trip) || (email.trim() && !isEmail(email.trim()))) {
      focusFirstError(formRef.current);
      return;
    }
    setBusy(true);
    const body = {
      ...(start === "trip" ? { fromTrip: trip } : {}),
      ...(name.trim() ? { customerName: name.trim() } : {}),
      ...(email.trim() ? { customerEmail: email.trim() } : {}),
      ...(inquiryId ? { inquiryId } : {}),
    };
    try {
      const { id } = await itineraryApi.create(body, intent.keyFor(body));
      intent.reset();
      void qc.invalidateQueries({ queryKey: ["admin", "itineraries"] });
      router.push(`/admin/itineraries/${id}`);
    } catch (e) {
      toastError("Couldn't start the itinerary", e);
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title="New itinerary"
      description={inquiryId ? "For the guest on this enquiry. Their name and email come across." : "A day-by-day plan you can tailor and share with a guest."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={create} loading={busy}>
            Start planning
          </Button>
        </>
      }
    >
      <form
        ref={formRef}
        noValidate
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <SegmentedControl
          label="Start from"
          value={start}
          onChange={setStart}
          options={[
            { value: "trip", label: "One of our trips" },
            { value: "blank", label: "A blank page" },
          ]}
        />
        {/* Fixed height, so switching between the two never moves the fields below. */}
        <div className="min-h-[4.75rem]">
          {start === "trip" ? (
            <Field
              label="Trip"
              error={tripError ?? (trips.isError ? "Couldn't load the trips. Close and try again, or start blank." : null)}
              hint={!tripError && chosen ? `${chosen.days} days in ${chosen.destination}. Its days, stays and inclusions come across.` : undefined}
            >
              {(c) => (
                <Select {...c} value={trip} onChange={(e) => setTrip(e.target.value)} loading={trips.isLoading}>
                  <option value="">Choose a trip</option>
                  {trips.data?.trips.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.name} · {t.days} days
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : (
            <p className="pt-1 text-[13px] leading-relaxed text-stone-600">You start with one empty day and add the rest. Good for a trip we don&apos;t run as a group.</p>
          )}
        </div>
        {!inquiryId && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Guest's name" optional>
              {(c) => <Input {...c} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={120} />}
            </Field>
            <Field label="Guest's email" optional error={emailError}>
              {(c) => <Input {...c} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />}
            </Field>
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
