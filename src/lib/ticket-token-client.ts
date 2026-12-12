/**
 * Browser-side memory of support-ticket tokens (see src/lib/ticket-access.ts).
 * A token opens one ticket; it is kept so a reload or a later visit on the
 * same device still opens the thread.
 */
const key = (ticketNumber: string) => `oxd-ticket:${ticketNumber.toUpperCase()}`;

export function rememberTicketToken(ticketNumber: string, token: string): void {
  try {
    window.localStorage.setItem(key(ticketNumber), token);
  } catch {
    // Private mode or storage full: the link in the email still works.
  }
}

export function ticketHeaders(ticketNumber: string): Record<string, string> | undefined {
  try {
    const token = window.localStorage.getItem(key(ticketNumber));
    return token ? { "x-ticket-token": token } : undefined;
  } catch {
    return undefined;
  }
}

/** Moves a token from the page address (?t=…) into storage and drops it from the address bar. */
export function absorbTicketTokenFromUrl(ticketNumber: string): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const token = url.searchParams.get("t");
  if (!token) return;
  rememberTicketToken(ticketNumber, token);
  url.searchParams.delete("t");
  window.history.replaceState(window.history.state, "", url.pathname + (url.search ? url.search : "") + url.hash);
}
