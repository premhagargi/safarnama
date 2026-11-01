/**
 * Scout points, exactly as the master plan §5A proposes them:
 *
 *   paid seat on a Tour        10 per seat   (provisional at payment)
 *   paid seat on a Vacation    15 per seat   (provisional at payment)
 *   traveller completes trip   +10 per traveller (seat points become final)
 *   cancelled / refunded       all points for that booking reversed
 *   Scout Pass                 earned at 20 travelled seats in a season
 *
 * Leads, clicks and messages score nothing — only real, paid seats do.
 *
 * Derived on read from Booking rows (never an edited total), so a refund
 * reverses points automatically and the board can always be rebuilt.
 */

export const POINTS = {
  tourSeat: 10,
  vacationSeat: 15,
  completedBonus: 10,
  scoutPassSeats: 20,
} as const;

export interface PointedBooking {
  status: string;
  travellers: number;
  packageType: "TOUR" | "VACATION";
}

export interface Points {
  provisional: number; // confirmed, trip not yet travelled
  final: number; // trip completed
  total: number;
  paidSeats: number;
  travelledSeats: number;
}

export function computePoints(bookings: PointedBooking[]): Points {
  let provisional = 0;
  let final = 0;
  let paidSeats = 0;
  let travelledSeats = 0;

  for (const b of bookings) {
    const perSeat = b.packageType === "VACATION" ? POINTS.vacationSeat : POINTS.tourSeat;
    if (b.status === "CONFIRMED") {
      provisional += perSeat * b.travellers;
      paidSeats += b.travellers;
    } else if (b.status === "COMPLETED") {
      final += (perSeat + POINTS.completedBonus) * b.travellers;
      paidSeats += b.travellers;
      travelledSeats += b.travellers;
    }
    // PENDING, PAYMENT_INITIATED, CANCELLED, EXPIRED, REFUND_*: score nothing.
  }
  return { provisional, final, total: provisional + final, paidSeats, travelledSeats };
}

/** "Aditi Sharma" → "Aditi S." — the board never shows anyone's full name. */
export function maskName(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "A Scout";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
