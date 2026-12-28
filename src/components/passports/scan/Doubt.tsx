"use client";
/** A question under one field: the passport itself can't prove this one, so the guest settles it. */
import * as copy from "@passport/copy";
import type { Field } from "@passport/core/types";

/** Dates spelled out, so a day and a month can't be swapped by eye. */
const shown = (field: Field, value: string) => (field === "dob" || field === "issuedOn" || field === "expiresOn" ? copy.longDate(value) : value);

export function Doubt({ id, field, value, question, onYes, onLook }: { id: string; field: Field; value: string; /** In place of the usual question, where one box holds two details. */ question?: string; onYes(): void; /** The guest is on this question, so the photo should show its line. */ onLook(): void }) {
  if (!value.trim())
    return (
      <p id={id} tabIndex={-1} onFocus={onLook} className="scroll-mt-80 outline-none t-body-sm rounded-xl bg-honey-soft px-3 py-2 text-ink">
        We couldn&rsquo;t read this one. Type it as it&rsquo;s printed on the page.
      </p>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-honey-soft py-1 pl-3 pr-1">
      <p className="t-body-sm min-w-0 flex-1 basis-40 py-1 text-ink">
        {question ?? copy.ask(field)} <strong className="font-semibold">{shown(field, value)}</strong>?
      </p>
      <button id={id} type="button" onClick={onYes} onFocus={onLook} className="min-h-11 scroll-mt-80 shrink-0 rounded-lg px-3 text-sm font-semibold text-ink underline underline-offset-4 hover:bg-ink/6 focus-visible:outline-2 focus-visible:outline-ink">
        Yes, it matches
      </button>
    </div>
  );
}
