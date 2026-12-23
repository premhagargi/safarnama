import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingSkeleton, BookingStatus } from "@/components/booking/BookingStatus";

export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false } };

export default function BookingPage() {
  return (
    <section className="booking-pages surface-paper pb-20 lg:pb-28">
      <div className="mx-auto max-w-[1120px] px-4 py-6 lg:px-8 lg:py-10">
        <Suspense fallback={<BookingSkeleton />}>
          <BookingStatus />
        </Suspense>
      </div>
    </section>
  );
}
