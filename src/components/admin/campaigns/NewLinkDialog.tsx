"use client";

import { useState, type FormEvent } from "react";
import { allTrips, tripPath } from "@/data/queries";
import { errorMessage } from "@/lib/admin/ui/errors";
import { focusFirstErrorIn } from "@/lib/admin/ui/focus-first-error";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { cleanDestination, cleanTag, LINK_MEDIUMS, LINK_SOURCES } from "@/lib/campaign-sources";
import { useIntentKey } from "@/lib/use-intent-key";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Field, Input, Select } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import { campaignApi } from "./api";

const PAGES = [
  { path: "/", label: "Home" },
  { path: "/tours/", label: "All tours" },
  { path: "/vacations/", label: "All vacations" },
  { path: "/club/", label: "The club" },
  { path: "/enquire/", label: "Enquiry form" },
];
const OTHER = "other";
const START = { name: "", page: "/", other: "", source: "instagram", medium: "social", campaign: "", content: "" };

export function NewLinkDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [form, setForm] = useState(START);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const intent = useIntentKey();
  const set = (patch: Partial<typeof START>) => setForm((f) => ({ ...f, ...patch }));

  const path = cleanDestination(form.page === OTHER ? form.other : form.page);
  const campaign = cleanTag(form.campaign);
  const errors = {
    name: form.name.trim() ? null : "Give it a name your team will recognise.",
    path: path ? null : "Use a page on this site, starting with a slash, like /stories/.",
    campaign: campaign ? null : "Give the campaign a name.",
  };

  const close = () => {
    if (busy) return;
    setForm(START);
    setTried(false);
    setFailure(null);
    onClose();
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    if (errors.name || errors.path || errors.campaign) {
      focusFirstErrorIn(e);
      return;
    }
    const body = {
      name: form.name.trim(),
      path: path!,
      source: form.source,
      medium: form.medium,
      campaign: campaign!,
      ...(form.content.trim() ? { content: form.content.trim() } : {}),
    };
    setBusy(true);
    setFailure(null);
    try {
      const made = await campaignApi.create(body, intent.keyFor(body));
      intent.reset();
      setForm(START);
      setTried(false);
      onCreated(made.id);
    } catch (err) {
      reportIfSessionExpired(err);
      setFailure(errorMessage(err, "Couldn't make the link. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      title="New campaign link"
      description="Share this link instead of the page's own address, and the CRM can tell you what it brought in."
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="new-link" variant="primary" loading={busy}>
            Make link
          </Button>
        </>
      }
    >
      <form id="new-link" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Name" hint="Only your team sees this." error={tried ? errors.name : null}>
          {(c) => <Input {...c} data-autofocus value={form.name} maxLength={120} placeholder="Spiti reel by Asha" onChange={(e) => set({ name: e.target.value })} />}
        </Field>
        <Field label="Opens this page">
          {(c) => (
            <Select {...c} value={form.page} onChange={(e) => set({ page: e.target.value })}>
              <optgroup label="Pages">
                {PAGES.map((p) => (
                  <option key={p.path} value={p.path}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Trips">
                {allTrips().map((t) => (
                  <option key={t.slug} value={tripPath(t)}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
              <option value={OTHER}>Another page on this site</option>
            </Select>
          )}
        </Field>
        {form.page === OTHER && (
          <Field label="Page address" error={tried ? errors.path : null}>
            {(c) => <Input {...c} value={form.other} maxLength={500} placeholder="/stories/" onChange={(e) => set({ other: e.target.value })} />}
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Where you'll share it">
            {(c) => (
              <Select {...c} value={form.source} onChange={(e) => set({ source: e.target.value })}>
                {LINK_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="As a">
            {(c) => (
              <Select {...c} value={form.medium} onChange={(e) => set({ medium: e.target.value })}>
                {LINK_MEDIUMS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field
          label="Campaign"
          hint={campaign && campaign !== form.campaign ? `Saved as ${campaign}` : "Use the same name on every link in the campaign, so they add up."}
          error={tried ? errors.campaign : null}
        >
          {(c) => <Input {...c} value={form.campaign} maxLength={80} placeholder="spiti-summer-2027" onChange={(e) => set({ campaign: e.target.value })} />}
        </Field>
        <Field label="Version" optional hint="To compare two posts in one campaign, like reel-1 and reel-2.">
          {(c) => <Input {...c} value={form.content} maxLength={60} onChange={(e) => set({ content: e.target.value })} />}
        </Field>
        <div aria-live="assertive">{failure && <Callout tone="danger" title="The link wasn't made">{failure}</Callout>}</div>
      </form>
    </Modal>
  );
}
