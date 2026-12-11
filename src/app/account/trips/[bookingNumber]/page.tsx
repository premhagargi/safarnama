import type { Metadata } from "next";
import { TripBooking } from "@/components/account/views/TripBooking";

export const metadata: Metadata = { title: "Your booking" };

export default async function Page({ params }: { params: Promise<{ bookingNumber: string }> }) {
  const { bookingNumber } = await params;
  return <TripBooking bookingNumber={decodeURIComponent(bookingNumber)} />;
}
