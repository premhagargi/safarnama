/**
 * GET /api/admin/departures/:id/manifest?as=travellers|rooms
 * The traveller list (default) or the rooming list for one departure, as CSV for the ground team.
 * Holds guests' names, phones and emergency contacts, so it is logged like any export.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { csvCell, departureMeta, manifestFor, roomingFrom } from "@/lib/admin/departures";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const as = new URL(req.url).searchParams.get("as") === "rooms" ? "rooms" : "travellers";
  const guard = await requireAdmin(req, { logAs: `Downloaded ${as === "rooms" ? "rooming list" : "manifest"}`, });
  if (!guard.ok) return guard.response;
  const meta = departureMeta(id);
  if (!meta) return NextResponse.json({ success: false, error: "Departure not found", code: "NOT_FOUND" }, { status: 404 });
  try {
    const lines = await manifestFor(guard.prisma, id);
    const table =
      as === "rooms"
        ? [["Room", "Type", "Guests", "Booking"], ...roomingFrom(lines).map((r) => [r.room, r.type, r.guests, r.bookings])]
        : [
            ["Booking", "Status", "City", "Room", "#", "Name", "Age", "Gender", "Lead guest", "Lead phone", "Lead email", "Emergency contact", "Emergency phone", "Photos", "Insurance"],
            ...lines.map((l) => [l.bookingNumber, l.status, l.city, l.room === "single" ? "Single" : "Twin share", l.index, l.name, l.age, l.gender, l.leadName, l.leadPhone, l.leadEmail, l.emergencyName, l.emergencyPhone, l.photos === "yes" ? "Agreed" : l.photos === "no" ? "Not agreed" : "Ask on the trip", l.insured ? "Confirmed at booking" : ""]),
          ];
    const csv = table.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const name = `${meta.trip.slug}-${meta.dep.start}-${as === "rooms" ? "rooming" : "manifest"}.csv`;
    return new NextResponse(csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("[admin/departures/manifest]", e);
    return NextResponse.json({ success: false, error: "Couldn't make the list. Try again." }, { status: 500 });
  }
}
