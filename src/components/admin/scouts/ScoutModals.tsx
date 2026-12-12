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
import type { ScoutItem } from "./types";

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
  const create = useMutation({
    mutationFn: () =>
      api("/api/admin/scouts/create", {
        body: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), cohort: form.cohort.trim() },
      }),
    onSuccess: async () => {
      toast.success(`${form.name.trim()} is now a scout`, { description: "Their referral link is active." });
      setForm({ name: "", email: "", phone: "", cohort: "" });
      onClose();
      await invalidateScoutDomain(queryClient);
    },
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a scout"
      description="Scouts earn rewards when their referrals book."
      footer={<FormFooter formId="create-scout" pending={create.isPending} submitLabel="Add scout" onClose={onClose} />}
    >
      <form id="create-scout" onSubmit={submit} className="space-y-4">
        {create.isError && <Callout tone="danger">{errorMessage(create.error, "The scout wasn't added.")}</Callout>}
        <Field label="Full name">{(c) => <Input {...c} data-autofocus required value={form.name} onChange={set("name")} />}</Field>
        <Field label="Email">{(c) => <Input {...c} type="email" required value={form.email} onChange={set("email")} />}</Field>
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
  const save = useMutation({
    mutationFn: () =>
      api(`/api/admin/scouts/${encodeURIComponent(scout.id)}`, { method: "PATCH", body: { name: name.trim(), cohort: cohort.trim() } }),
    onSuccess: async () => {
      toast.success("Scout updated");
      onClose();
      await invalidateScoutDomain(queryClient);
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${scout.name}`}
      footer={<FormFooter formId="edit-scout" pending={save.isPending} submitLabel="Save changes" onClose={onClose} />}
    >
      <form
        id="edit-scout"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-4"
      >
        {save.isError && <Callout tone="danger">{errorMessage(save.error, "Changes weren't saved.")}</Callout>}
        <Field label="Full name">{(c) => <Input {...c} data-autofocus required value={name} onChange={(e) => setName(e.target.value)} />}</Field>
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
  const amount = Number(points);
  const invalid = !Number.isInteger(amount) || amount <= 0;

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
      title="Award points"
      description={`${scout.name} has ${formatCount(scout.pointsBalance)} points.`}
      footer={<FormFooter formId="award-points" pending={award.isPending} submitLabel="Award points" onClose={onClose} />}
    >
      <form
        id="award-points"
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) award.mutate();
        }}
        className="space-y-4"
      >
        {award.isError && <Callout tone="danger">{errorMessage(award.error, "Points weren't awarded.")}</Callout>}
        <Field label="Points" error={points && invalid ? "Enter a whole number above zero." : null}>
          {(c) => (
            <Input {...c} data-autofocus inputMode="numeric" required value={points} onChange={(e) => setPoints(e.target.value)} className="oxd-num" />
          )}
        </Field>
        <Field label="Reason" hint="The scout sees this in their rewards history.">
          {(c) => <Input {...c} required value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </form>
    </Modal>
  );
}
