"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { invalidateScoutDomain } from "@/lib/admin-query";
import { errorMessage } from "@/lib/admin/ui/errors";
import { formatCount } from "@/lib/admin/ui/format";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Field, Input } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import { focusFirstErrorIn } from "@/lib/admin/ui/focus-first-error";
import type { ScoutItem } from "./types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function FormFooter({ formId, pending, submitLabel, onClose }: { formId: string; pending: boolean; submitLabel: string; onClose: () => void }) {
  return (
    <>
      <Button variant="ghost" onClick={onClose} disabled={pending}>
        Cancel
      </Button>
      <Button type="submit" form={formId} variant="primary" loading={pending}>
        {submitLabel}
      </Button>
    </>
  );
}

/** Onboard a new scout; the API issues their referral code. */
export function CreateScoutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", phone: "", cohort: "" });
  const [touched, setTouched] = useState(false);
  const errors = {
    name: form.name.trim() ? null : "Enter the scout's full name.",
    email: !form.email.trim()
      ? "Enter their email. Their referral link and rewards go there."
      : EMAIL.test(form.email.trim())
        ? null
        : "That doesn't look like an email address. Check it for typos.",
  };
  const create = useMutation({
    mutationFn: () =>
      api("/api/admin/scouts/create", {
        body: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), cohort: form.cohort.trim() },
      }),
    onSuccess: async () => {
      toast.success(`${form.name.trim()} is now a scout`, { description: "Their referral link is active." });
      setForm({ name: "", email: "", phone: "", cohort: "" });
      setTouched(false);
      onClose();
      await invalidateScoutDomain(queryClient);
    },
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (create.isPending) return;
    setTouched(true);
    if (errors.name || errors.email) {
      focusFirstErrorIn(e);
      return;
    }
    create.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={create.isPending}
      title="Add a scout"
      description="Scouts earn rewards when their referrals book."
      footer={<FormFooter formId="create-scout" pending={create.isPending} submitLabel="Add scout" onClose={onClose} />}
    >
      <form id="create-scout" onSubmit={submit} noValidate className="space-y-4">
        {create.isError && (
          <Callout tone="danger" title="The scout wasn't added">
            {errorMessage(create.error, "Try again.")}
          </Callout>
        )}
        <Field label="Full name" error={touched ? errors.name : null}>
          {(c) => <Input {...c} data-autofocus autoComplete="off" value={form.name} onChange={set("name")} />}
        </Field>
        <Field label="Email" error={touched ? errors.email : null}>
          {(c) => <Input {...c} type="email" autoComplete="off" value={form.email} onChange={set("email")} />}
        </Field>
        <Field label="Phone" optional>
          {(c) => <Input {...c} type="tel" value={form.phone} onChange={set("phone")} placeholder="+91 98765 43210" />}
        </Field>
        <Field label="Cohort" optional hint="Groups scouts for reporting, e.g. COHORT-2026-ALPHA.">
          {(c) => <Input {...c} value={form.cohort} onChange={set("cohort")} />}
        </Field>
      </form>
    </Modal>
  );
}

export function EditScoutModal({ scout, onClose }: { scout: ScoutItem | null; onClose: () => void }) {
  if (!scout) return null;
  return <EditScoutDialog key={scout.id} scout={scout} onClose={onClose} />;
}

function EditScoutDialog({ scout, onClose }: { scout: ScoutItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(scout.name);
  const [cohort, setCohort] = useState(scout.cohort === "—" ? "" : scout.cohort);
  const [touched, setTouched] = useState(false);
  const nameError = name.trim() ? null : "The scout needs a name.";
  const save = useMutation({
    mutationFn: () =>
      api(`/api/admin/scouts/${encodeURIComponent(scout.id)}`, { method: "PATCH", body: { name: name.trim(), cohort: cohort.trim() } }),
    onSuccess: async () => {
      toast.success(`${name.trim()} updated`);
      onClose();
      await invalidateScoutDomain(queryClient);
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      busy={save.isPending}
      title={`Edit ${scout.name}`}
      footer={<FormFooter formId="edit-scout" pending={save.isPending} submitLabel="Save changes" onClose={onClose} />}
    >
      <form
        id="edit-scout"
        onSubmit={(e) => {
          e.preventDefault();
          if (save.isPending) return;
          setTouched(true);
          if (nameError) {
            focusFirstErrorIn(e);
            return;
          }
          save.mutate();
        }}
        noValidate
        className="space-y-4"
      >
        {save.isError && (
          <Callout tone="danger" title="Your changes weren't saved">
            {errorMessage(save.error, "Try again.")}
          </Callout>
        )}
        <Field label="Full name" error={touched ? nameError : null}>
          {(c) => <Input {...c} data-autofocus value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Cohort" optional>
          {(c) => <Input {...c} value={cohort} onChange={(e) => setCohort(e.target.value)} />}
        </Field>
      </form>
    </Modal>
  );
}

export function AwardPointsModal({ scout, onClose }: { scout: ScoutItem | null; onClose: () => void }) {
  if (!scout) return null;
  return <AwardPointsDialog key={scout.id} scout={scout} onClose={onClose} />;
}

function AwardPointsDialog({ scout, onClose }: { scout: ScoutItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [points, setPoints] = useState("500");
  const [reason, setReason] = useState("Referral bonus");
  const [touched, setTouched] = useState(false);
  const amount = Number(points);
  const invalid = !points.trim() || !Number.isInteger(amount) || amount <= 0;

  const intent = useIntentKey();
  const award = useMutation({
    mutationFn: () => {
      const body = {
        data: { type: "POINTS", amount, title: reason.trim() || "Points awarded", notes: reason.trim() },
        status: "APPROVED",
      };
      return api(`/api/admin/scouts/${encodeURIComponent(scout.id)}/rewards`, { body, idempotencyKey: intent.keyFor(body) });
    },
    onSuccess: async () => {
      intent.reset();
      toast.success(`${formatCount(amount)} points awarded to ${scout.name}`);
      onClose();
      await invalidateScoutDomain(queryClient);
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      busy={award.isPending}
      title="Award points"
      description={`${scout.name} has ${formatCount(scout.pointsBalance)} points.`}
      footer={<FormFooter formId="award-points" pending={award.isPending} submitLabel="Award points" onClose={onClose} />}
    >
      <form
        id="award-points"
        onSubmit={(e) => {
          e.preventDefault();
          if (award.isPending) return;
          setTouched(true);
          if (invalid) {
            focusFirstErrorIn(e);
            return;
          }
          award.mutate();
        }}
        noValidate
        className="space-y-4"
      >
        {award.isError && (
          <Callout tone="danger" title="No points were awarded">
            {errorMessage(award.error, "Try again.")}
          </Callout>
        )}
        <Field label="Points" error={(touched || points) && invalid ? "Enter a whole number above zero." : null}>
          {(c) => (
            <Input {...c} data-autofocus inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value)} className="oxd-num" />
          )}
        </Field>
        <Field label="Reason" hint="The scout sees this in their rewards history.">
          {(c) => <Input {...c} value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </form>
    </Modal>
  );
}
