import type { LeaveTrip } from "@/data/leave-trips";
import { countWord, dateSpan } from "@/lib/leave";

export function leaveLine(t: LeaveTrip): string {
  if (t.leave === 0) return "No leave needed.";
  return `${countWord(t.leave)} ${t.leave === 1 ? "day" : "days"} of leave.`;
}

export function whenLine(t: LeaveTrip): string {
  const when = `${dateSpan(t.start, t.end, false)}${t.holiday ? `, over ${t.holiday}` : ""}.`;
  return t.leavesOn ? `${when} You leave home on ${t.leavesOn}.` : when;
}
