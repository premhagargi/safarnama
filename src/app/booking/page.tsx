import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingStatus } from "@/components/booking/BookingStatus";

export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false } };

export default function BookingPage() {
  return (
    <section className="surface-paper section">
      <div className="wrap">
        <Suspense fallback={<p className="text-ink-muted">Checking your booking…</p>}>
          <BookingStatus />
        </Suspense>
      </div>
    </section>
  );
}
