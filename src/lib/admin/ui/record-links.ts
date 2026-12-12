/** Deep links into list pages that open the record's drawer. */
export function bookingHref(bookingNumber: string): string {
  const bn = encodeURIComponent(bookingNumber);
  return `/admin/bookings?q=${bn}&open=${bn}`;
}

export function ticketHref(ticketNumber: string): string {
  const tn = encodeURIComponent(ticketNumber);
  return `/admin/tickets?q=${tn}&open=${tn}`;
}

export function refundHref(refundNumber: string): string {
  const rn = encodeURIComponent(refundNumber);
  return `/admin/refunds?q=${rn}&open=${rn}`;
}
/** Admin routes for linking a customer from anywhere in the CRM. */
export function customerHref(id: string): string {
  return `/admin/customers/${encodeURIComponent(id)}`;
}

/** Use when only an email is known: opens the customer list filtered to it. */
export function customerSearchHref(emailOrName: string): string {
  return `/admin/customers?q=${encodeURIComponent(emailOrName)}`;
}
