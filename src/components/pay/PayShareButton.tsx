"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { toastError } from "@/lib/error-toast";
import { rupees } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";

/** Pays one share from its link (demo checkout: no money moves), then shows the page as paid. */
export function PayShareButton({ token, amount }: { token: string; amount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api(`/api/pay/${token}`, { body: {} });
      toast.success("Your share is paid");
      router.refresh();
    } catch (e) {
      toastError("Payment didn't finish", e, { fallback: "Nothing was charged. Try again." });
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void pay()}
      disabled={busy}
      aria-busy={busy}
      className="inline-flex min-h-12 min-w-[12rem] items-center justify-center gap-2 rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep disabled:cursor-wait disabled:opacity-70"
    >
      {busy ? <Spinner size={16} className="text-white" /> : null}
      {busy ? "Paying" : `Pay ${rupees(amount)}`}
    </button>
  );
}
