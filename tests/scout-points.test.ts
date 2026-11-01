import { describe, it, expect } from "vitest";
import { computePoints, maskName, POINTS } from "@/lib/scout-points";

describe("Scout points (master plan §5A)", () => {
  it("scores a paid Tour seat at 10 and a Vacation seat at 15, provisionally", () => {
    const p = computePoints([
      { status: "CONFIRMED", travellers: 2, packageType: "TOUR" },
      { status: "CONFIRMED", travellers: 1, packageType: "VACATION" },
    ]);
    expect(p.provisional).toBe(2 * 10 + 15);
    expect(p.final).toBe(0);
    expect(p.paidSeats).toBe(3);
  });

  it("makes points final, with the completion bonus, once the trip is travelled", () => {
    const p = computePoints([{ status: "COMPLETED", travellers: 2, packageType: "TOUR" }]);
    expect(p.final).toBe(2 * (POINTS.tourSeat + POINTS.completedBonus));
    expect(p.travelledSeats).toBe(2);
  });

  it("scores nothing for unpaid, cancelled, expired or refunded bookings (reversal)", () => {
    const p = computePoints(
      ["PENDING", "PAYMENT_INITIATED", "CANCELLED", "EXPIRED", "REFUND_PENDING", "REFUNDED"].map((status) => ({
        status,
        travellers: 4,
        packageType: "TOUR" as const,
      }))
    );
    expect(p.total).toBe(0);
    expect(p.paidSeats).toBe(0);
  });

  it("masks names so the board never shows a full name", () => {
    expect(maskName("Aditi Sharma")).toBe("Aditi S.");
    expect(maskName("Prem")).toBe("Prem");
    expect(maskName("  ")).toBe("A Scout");
    expect(maskName(null)).toBe("A Scout");
  });
});
