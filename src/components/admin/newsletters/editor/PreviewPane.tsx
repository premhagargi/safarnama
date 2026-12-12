"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { renderNewsletter } from "@/lib/newsletter/render";
import { mergeTags } from "@/lib/newsletter/blocks";
import { EmailFrame, type PreviewDevice } from "./EmailFrame";
import type { Doc } from "./use-newsletter-doc";

const SAMPLE_READER = { firstName: "Aanya" };

/** The email exactly as a reader gets it, rendered by the same code the sender uses. */
export function PreviewPane({ doc, className, frameClassName }: { doc: Doc; className?: string; frameClassName?: string }) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const deferred = useDeferredValue(doc);
  const html = useMemo(
    () =>
      renderNewsletter(deferred, {
        reader: SAMPLE_READER,
        unsubscribeUrl: "#unsubscribe",
        siteUrl: typeof window === "undefined" ? undefined : window.location.origin,
      }).html,
    [deferred]
  );
  const subject = mergeTags(doc.subject, SAMPLE_READER).trim();
  const preheader = mergeTags(doc.preheader, SAMPLE_READER).trim();

  return (
    <section aria-label="Preview" className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex items-center justify-between gap-3 pb-3">
        <p className="text-xs text-stone-500">
          Preview for a reader named <span className="font-medium text-stone-700">{SAMPLE_READER.firstName}</span>
        </p>
        <SegmentedControl
          label="Preview size"
          value={device}
          onChange={setDevice}
          options={[
            { value: "desktop", label: "Desktop" },
            { value: "phone", label: "Phone" },
          ]}
        />
      </div>

      {/* How it sits in an inbox list: sender, subject, preview text. */}
      <div className="mb-3 rounded-lg border border-stone-200 bg-white px-3 py-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-[13px] font-semibold text-stone-900">ONE X DESTINY</p>
          <p className="shrink-0 text-[11px] text-stone-500">9:41 AM</p>
        </div>
        <p className={cn("truncate text-[13px]", subject ? "font-medium text-stone-900" : "italic text-stone-400")}>{subject || "No subject yet"}</p>
        <p className="truncate text-[13px] text-stone-500">{preheader || "Add preview text so the inbox shows more than the first line."}</p>
      </div>

      <div className={cn("min-h-0 flex-1 overflow-hidden rounded-xl border border-stone-200 bg-[#f4efe6]", frameClassName)}>
        {device === "desktop" ? (
          <EmailFrame html={html} device="desktop" title="Email preview, desktop" className="h-full w-full" />
        ) : (
          <div className="flex h-full justify-center px-3 pt-4">
            <div className="h-full w-full max-w-[375px] overflow-hidden rounded-t-[28px] border-x-[6px] border-t-[6px] border-stone-900 bg-white">
              <EmailFrame html={html} device="phone" title="Email preview, phone" className="h-full w-full" />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
