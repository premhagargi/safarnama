import type { Metadata } from "next";
import { TripInvoice } from "@/components/account/views/TripInvoice";

export const metadata: Metadata = { title: "Invoice" };

export default async function Page({ params }: { params: Promise<{ bookingNumber: string }> }) {
  const { bookingNumber } = await params;
  return <TripInvoice bookingNumber={decodeURIComponent(bookingNumber)} />;
}
