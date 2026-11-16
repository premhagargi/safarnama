import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerPortal } from "@/components/account/CustomerPortal";
import { Spinner } from "@/components/ui/Spinner";

export const metadata: Metadata = {
  title: "My Bookings & Account — ONE-X DESTINY",
  description: "View upcoming expeditions, download tax receipts, manage saved co-travellers, and redeem journey credits.",
  robots: { index: false, follow: true },
};

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
          <Spinner size={26} className="text-slate-800" />
          <p className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-wider text-slate-500">
            Opening your account…
          </p>
        </div>
      }
    >
      <CustomerPortal />
    </Suspense>
  );
}
