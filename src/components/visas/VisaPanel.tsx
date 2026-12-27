"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { apiUpload, guestMessage } from "@/lib/client-api";
import { Spinner } from "@/components/ui/Spinner";
import { MAX_FILE_BYTES } from "@/lib/documents/rules";
import { visaStatusText, type VisaRoute, type VisaStatus } from "@/lib/visas/rules";

/** Phone photos are often over the limit, so large images are resized before upload. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= MAX_FILE_BYTES / 2) return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
    return blob && blob.size < file.size ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

const TONE: Record<VisaStatus, string> = {
  NOT_STARTED: "text-ink-muted",
  SUBMITTED: "text-ink-soft",
  APPLIED: "text-ink-soft",
  APPROVED: "text-ok-paper",
  REJECTED: "text-crimson",
};

/** One traveller's visa on the documents page: where it stands, and the one thing to do next. */
export function VisaPanel({
  token,
  index,
  route,
  status,
  note,
  country,
  readOnly = false,
}: {
  token: string;
  index: number;
  route: Exclude<VisaRoute, "NONE">;
  status: VisaStatus;
  note: string | null;
  country: string;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const team = route === "TEAM";
  const canSend = !readOnly && (status === "NOT_STARTED" || status === "REJECTED" || status === "SUBMITTED");
  const id = (n: string) => `v${index}-${n}`;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return setProblem(team ? "Choose a photo." : "Choose the approved visa file.");
    if (form.get("consent") !== "yes") return setProblem("Please tick the box so we can keep this.");
    setBusy(true);
    setProblem(null);
    try {
      const small = await shrink(file);
      if (small.size > MAX_FILE_BYTES) return setProblem("That file is over 3.5 MB. Choose a smaller one.");
      form.set("file", small);
      form.set("traveller", String(index));
      await apiUpload(`/api/documents/${token}/visa`, form);
      setOpen(false);
      toast.success(team ? `Photo for the ${country} visa sent` : `${country} visa sent`, { description: "We'll check it and tell you if anything needs changing." });
      router.refresh();
    } catch (err) {
      setProblem(guestMessage(err, "We couldn't save that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 border-t border-paper-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-ink">{country} visa</p>
          <p className={`t-body-sm ${TONE[status]}`}>{visaStatusText(route, status)}</p>
          {status === "REJECTED" && note ? <p className="t-body-sm text-ink-soft">{note}</p> : null}
        </div>
        {status === "APPROVED" ? (
          <a href={`/api/documents/${token}/visa/${index}/`} className="btn btn-ghost-paper" download>
            Download visa
          </a>
        ) : canSend ? (
          open ? (
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-expanded
              aria-label={`Minimise ${country} visa`}
              disabled={busy}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-paper-50 hover:text-ink disabled:opacity-50"
            >
              <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
                <path d="M5 10h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          ) : (
            <button type="button" onClick={() => setOpen(true)} aria-expanded={false} disabled={busy} className="btn btn-ghost-paper">
              {status === "SUBMITTED" ? "Replace" : team ? "Add photo" : "Upload visa"}
            </button>
          )
        ) : null}
      </div>

      {open && (
        <form onSubmit={submit} onChange={() => setProblem(null)} noValidate className="mt-4 grid gap-4">
          <div className="field">
            <label htmlFor={id("file")}>{team ? "Recent photo of the traveller" : "Approved visa (PDF or photo)"}</label>
            <input id={id("file")} name="file" type="file" accept={team ? "image/jpeg,image/png" : "image/jpeg,image/png,application/pdf"} />
            <p className="t-body-sm text-ink-muted">
              {team
                ? "Taken in the last 6 months: plain white background, face straight on, no glasses or cap. JPG or PNG."
                : "The approval email's PDF or a clear photo of it. Up to 3.5 MB."}
            </p>
          </div>
          <label className="check text-ink-soft">
            <input type="checkbox" name="consent" value="yes" />
            <span>
              One X Destiny may keep this to {team ? "apply for this traveller's visa through its accredited partner" : "check this traveller's visa"} for this trip. It&rsquo;s deleted 30 days after the trip.
            </span>
          </label>
          <div className="grid justify-items-start gap-2">
            <button type="submit" disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-44">
              {busy ? <Spinner size={14} className="text-ivory" /> : null}
              {busy ? "Sending securely" : team ? "Send photo" : "Send visa"}
            </button>
            {problem && (
              <p role="alert" className="t-body-sm text-crimson">
                {problem}
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
