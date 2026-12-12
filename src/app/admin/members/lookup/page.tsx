"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { formatCount } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { Card, CardBody } from "@/components/admin/ui/Card";
import { Field, Input } from "@/components/admin/ui/Field";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Badge } from "@/components/admin/ui/Badge";
import { Callout } from "@/components/admin/ui/Callout";
import { DetailList } from "@/components/admin/ui/DetailList";
import type { MemberLookupRecord } from "@/components/admin/members/types";

/** /api/club/status answers plain JSON (not the API envelope), with `error` on 4xx/5xx. */
async function lookupMember(phone: string): Promise<MemberLookupRecord> {
  try {
    const res = await fetch("/api/club/status/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    return (await res.json()) as MemberLookupRecord;
  } catch {
    return { found: false, error: "The membership service couldn't be reached. Try again." };
  }
}

export default function AdminMemberLookupPage() {
  const [phone, setPhone] = useState("");
  const lookup = useMutation({ mutationFn: lookupMember });
  const result = lookup.data;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phone.trim()) lookup.mutate(phone.trim());
  };

  return (
    <>
      <PageHeader
        title="Member lookup"
        description="Check a caller's membership, travel credit and perks from their phone number."
        actions={
          <ButtonLink href="/admin/members" icon="arrowLeft">
            Club invitations
          </ButtonLink>
        }
      />

      <Card className="max-w-xl">
        <CardBody>
          <form onSubmit={submit} className="flex items-end gap-2">
            <Field label="Phone number, with country code" className="flex-1">
              {(control) => (
                <Input {...control} type="tel" required autoComplete="off" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
              )}
            </Field>
            <Button type="submit" variant="primary" icon="search" loading={lookup.isPending}>
              Look up
            </Button>
          </form>
        </CardBody>
      </Card>

      <div aria-live="polite" className="max-w-xl">
        {result &&
          (result.found ? (
            <Card>
              <CardBody>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge tone="green" dot>
                      {result.statusLabel ?? "Member"}
                    </Badge>
                    <h2 className="mt-2 text-lg font-semibold text-stone-900">{result.firstName}</h2>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-stone-500">Member number</p>
                    <p className="oxd-num font-semibold text-stone-900">{result.memberNumber ?? "—"}</p>
                  </div>
                </div>
                <div className="mt-5">
                  <DetailList
                    items={[
                      { label: "Tier", value: result.tier ?? "—" },
                      { label: "Travel credit", value: result.credits ?? "—" },
                      { label: "Trips completed", value: formatCount(result.completedTrips ?? 0) },
                    ]}
                  />
                </div>
                {result.perks && result.perks.length > 0 && (
                  <ul className="mt-5 space-y-1.5 border-t border-stone-100 pt-4">
                    {result.perks.map((perk) => (
                      <li key={perk} className="flex items-center gap-2 text-[13px] text-stone-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-crimson" aria-hidden="true" />
                        {perk}
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          ) : (
            <Callout tone={result.error ? "warning" : "info"}>
              {result.error ?? result.message ?? "No membership found for this number."}
            </Callout>
          ))}
      </div>
    </>
  );
}
