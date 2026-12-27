"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { logout, useSession } from "@/lib/scout-session";
import { allTrips } from "@/data/queries";
import type { CustomerBooking, CustomerTicket, SavedTravellerItem, WalletData } from "./types";
import { isReservation } from "@/lib/payments-mode";

export function useBookings() {
  const { me } = useSession();
  return useQuery({
    queryKey: ["customer", "bookings"],
    queryFn: () => api<{ bookings: CustomerBooking[] }>("/api/user/bookings"),
    enabled: !!me,
    select: (d) => d.bookings,
  });
}

export function useTravellers() {
  const { me } = useSession();
  return useQuery({
    queryKey: ["customer", "travellers"],
    queryFn: () => api<{ travellers: SavedTravellerItem[] }>("/api/user/travellers"),
    enabled: !!me,
    select: (d) => d.travellers,
  });
}

export function useWallet() {
  const { me } = useSession();
  return useQuery({
    queryKey: ["customer", "wallet"],
    queryFn: () => api<WalletData>("/api/user/wallet"),
    enabled: !!me,
  });
}

export function useTickets() {
  const { me } = useSession();
  return useQuery({
    queryKey: ["customer", "tickets"],
    queryFn: () => api<{ tickets: CustomerTicket[] }>("/api/user/tickets"),
    enabled: !!me,
    select: (d) => d.tickets,
  });
}

export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      queryClient.clear();
      toast.success("Signed out");
      router.push("/");
    } catch {
      toast.error("Couldn't sign you out", { description: "Check your connection and try again." });
    } finally {
      setSigningOut(false);
    }
  };

  return { signOut, signingOut };
}

/* ── Bookings ───────────────────────────────────────────────── */

/** Package slugs are "<trip>--<departure>--<origin>" (see prisma/seed.ts). */
export function tripFor(booking: CustomerBooking) {
  const [tripSlug, departureId, origin] = booking.package?.slug.split("--") ?? [];
  const trip = allTrips().find((t) => t.slug === tripSlug);
  const departure = trip?.departures.find((d) => d.id === departureId);
  return { trip, departure, origin };
}

export type BookingGroup = "upcoming" | "past" | "cancelled";

export function bookingGroup(booking: CustomerBooking): BookingGroup {
  if (["CANCELLED", "EXPIRED", "REFUND_PENDING", "REFUNDED"].includes(booking.status)) return "cancelled";
  const end = tripFor(booking).departure?.end;
  const today = new Date().toLocaleDateString("en-CA");
  if (booking.status === "COMPLETED" || (end && end < today)) return "past";
  return "upcoming";
}

const STATUS: Record<CustomerBooking["status"], { label: string; tone: "ok" | "warn" | "off" }> = {
  PENDING: { label: "Awaiting payment", tone: "warn" },
  PAYMENT_INITIATED: { label: "Awaiting payment", tone: "warn" },
  CONFIRMED: { label: "Confirmed", tone: "ok" },
  COMPLETED: { label: "Completed", tone: "ok" },
  CANCELLED: { label: "Cancelled", tone: "off" },
  EXPIRED: { label: "Expired", tone: "off" },
  REFUND_PENDING: { label: "Cancelled, refund on its way", tone: "warn" },
  REFUNDED: { label: "Cancelled, refunded", tone: "off" },
};

export const bookingStatus = (booking: CustomerBooking) =>
  isReservation(booking) ? { label: "Reserved, payment due", tone: "warn" as const } : STATUS[booking.status];
