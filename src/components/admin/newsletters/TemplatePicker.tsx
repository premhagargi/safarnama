"use client";

/** Choose how a new newsletter starts. One list on the left, the real email on the right. */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { TEMPLATES, type TemplateKey } from "@/lib/newsletter/templates";
import { renderNewsletter } from "@/lib/newsletter/render";
import { useIntentKey } from "@/lib/use-intent-key";
import { errorMessage } from "@/lib/admin/ui/errors";
import { cn } from "@/lib/admin/ui/cn";
import { EmailFrame } from "./editor/EmailFrame";
import { newsletterApi } from "./api";

export function TemplatePicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [choice, setChoice] = useState<TemplateKey>("trip-launch");
  const [busy, setBusy] = useState(false);
  const intent = useIntentKey();

  const html = useMemo(() => {
    const t = TEMPLATES.find((x) => x.key === choice)!;
    const origin = typeof window === "undefined" ? undefined : window.location.origin;
    return renderNewsletter(
      { subject: t.subject, preheader: t.preheader, blocks: t.blocks() },
      { reader: { firstName: "Aanya" }, unsubscribeUrl: "#", siteUrl: origin }
    ).html;
  }, [choice]);

  const create = async () => {
    setBusy(true);
    try {
      const { id } = await newsletterApi.create(choice, intent.keyFor({ choice }));
      intent.reset();
      router.push(`/admin/newsletters/${id}`);
    } catch (e) {
      toast.error("Couldn't start the newsletter", { description: errorMessage(e) });
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      size="lg"
      title="New newsletter"
      description="Pick a starting point. Every word and photo can be changed."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={create} loading={busy}>
            Start writing
          </Button>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[15rem_1fr]">
        <div role="radiogroup" aria-label="Starting point" className="flex flex-col gap-1">
          {TEMPLATES.map((t) => {
            const on = t.key === choice;
            return (
              <button
                key={t.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setChoice(t.key)}
                onDoubleClick={create}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-left transition-colors duration-quick",
                  on ? "bg-stone-900 text-white" : "text-stone-800 hover:bg-stone-100"
                )}
              >
                <span className="block text-[13px] font-medium">{t.name}</span>
                <span className={cn("mt-0.5 block text-xs", on ? "text-stone-300" : "text-stone-500")}>{t.useFor}</span>
              </button>
            );
          })}
        </div>
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-[#f4efe6]">
          <EmailFrame html={html} title="Template preview" className="h-[22rem] md:h-[26rem]" />
        </div>
      </div>
    </Modal>
  );
}
