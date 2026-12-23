import { useQuery } from "@tanstack/react-query";
import { COOLING_HOURS, COOLING_MIN_DAYS, POLICY_SUMMARY, REFUND_BANK_DAYS } from "@/lib/cancellation-policy";
import { api } from "~/lib/api";
import { useGuest } from "~/lib/session";

export interface Message {
  id: string;
  senderRole: string;
  senderName: string;
  message: string;
  createdAt: string;
}
export interface Question {
  id: string;
  ticketNumber: string;
  subject: string;
  status: string;
  bookingNumber: string | null;
  createdAt: string;
  lastMessage: Message | null;
}
export interface Talk extends Omit<Question, "lastMessage"> {
  messages: Message[];
}

export const STATE: Record<string, { text: string; tone: "you" | "us" | "over" }> = {
  OPEN: { text: "With us", tone: "us" },
  IN_PROGRESS: { text: "With us", tone: "us" },
  WAITING_ON_CUSTOMER: { text: "Waiting for you", tone: "you" },
  RESOLVED: { text: "Sorted", tone: "over" },
  CLOSED: { text: "Closed", tone: "over" },
};

export function useQuestions() {
  const guest = useGuest();
  return useQuery({ queryKey: ["mine", "questions"], queryFn: ({ signal }) => api<{ tickets: Question[] }>("/api/user/tickets", { signal }).then((r) => r.tickets), enabled: Boolean(guest), staleTime: 15_000 });
}

export function useTalk(number: string) {
  const guest = useGuest();
  return useQuery({
    queryKey: ["mine", "talk", number],
    queryFn: ({ signal }) => api<Talk>(`/api/support/tickets/${encodeURIComponent(number)}`, { signal }),
    enabled: Boolean(guest),
    // Answers show up while someone waits on this screen. It stops when they leave it.
    refetchInterval: 15_000,
  });
}

/** What people write to us about. The words are the guest's; the team files it by the value. */
export const ABOUT = [
  { value: "GENERAL_CONCIERGE", label: "A trip" },
  { value: "BOOKING_MODIFICATION", label: "Changing a booking" },
  { value: "PAYMENT_AND_INVOICE", label: "Payment" },
  { value: "CANCELLATION_REFUND", label: "A refund" },
  { value: "TRANSIT_AND_PICKUP", label: "Pickup" },
  { value: "STAY_AND_HOTEL", label: "The stay" },
  { value: "ON_TRIP_EMERGENCY", label: "I’m on my trip" },
] as const;

/** Only what the app and the site really do today. */
export const ANSWERS = [
  { q: "What do I get back if I cancel?", a: `Within ${COOLING_HOURS} hours of booking, all of it, if the trip is ${COOLING_MIN_DAYS} days away or more. After that: ${POLICY_SUMMARY.toLowerCase()}. Open your trip and tap Cancel this trip to see the exact amount before you decide.` },
  { q: "When does a refund reach me?", a: `It goes back to how you paid. Banks take ${REFUND_BANK_DAYS} from the day we send it. The bank’s reference shows on your trip once we have it.` },
  { q: "Can I change my date or add someone?", a: "Yes, if there are seats. Write to us with your booking number and what you’d like, and we’ll do it for you." },
  { q: "When do you need my passport?", a: "For a trip abroad, soon after you book. In India we ask for an ID only when a stay or a permit needs one. Your trip shows it as the next thing to do." },
  { q: "Where is my invoice?", a: "On your booked trip, under Your booking. You can share it as a PDF." },
];
