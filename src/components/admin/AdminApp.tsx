"use client";

import { Fragment, useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, api } from "@/lib/client-api";
import { logout, useSession } from "@/lib/scout-session";
import { rupees } from "@/lib/format";
import { Logo } from "@/components/brand/Logo";
import { toast } from "sonner";

type Tab = "overview" | "bookings" | "tickets" | "inquiries" | "scouts" | "leads";
const TABS: [Tab, string][] = [
  ["overview", "Overview"],
  ["bookings", "Bookings"],
  ["tickets", "Support Tickets"],
  ["inquiries", "Inquiries"],
  ["scouts", "Scouts"],
  ["leads", "Explorer leads"],
];

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * The team's console. Every panel is a thin view over an existing admin API;
 * nothing here computes money or points, it only reads and issues the same
 * commands the API already guards (role-checked server-side on every call).
 */
export function AdminApp() {
  const { me, refresh } = useSession();
  const [tab, setTab] = useState<Tab>("overview");

  if (me === undefined) return <Pad><p className="text-ink-muted" role="status">Loading…</p></Pad>;
  if (!me || (me.role !== "ADMIN" && me.role !== "SUPER_ADMIN")) return <AdminLogin signedInAs={me?.email} onDone={refresh} />;

  return (
    <div className="surface-paper min-h-[80svh]">
      <div className="border-b border-paper-line">
        <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
          <div className="flex items-center gap-3">
            <Logo tone="paper" size="sm" />
            <span className="h-4 w-px bg-paper-line" />
            <p className="t-meta text-brass">Admin · {me.role === "SUPER_ADMIN" ? "Super admin" : "Admin"}</p>
          </div>
          <nav aria-label="Admin sections" className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={`min-h-10 whitespace-nowrap px-3 text-[0.875rem] font-medium ${tab === id ? "border-b-2 border-ink text-ink" : "text-ink-muted hover:text-ink"}`}>
                {label}
              </button>
            ))}
          </nav>
          <button type="button" className="link-arrow" onClick={async () => { await logout().catch(() => null); refresh(); }}>Sign out</button>
        </div>
      </div>
      <div className="wrap py-10 lg:py-14">
        {tab === "overview" && <Overview />}
        {tab === "bookings" && <Bookings superAdmin={me.role === "SUPER_ADMIN"} />}
        {tab === "tickets" && <SupportTickets />}
        {tab === "inquiries" && <Inquiries />}
        {tab === "scouts" && <Scouts />}
        {tab === "leads" && <Leads />}
      </div>
    </div>
  );
}

/* ── Sign in ───────────────────────────────────────────────── */
function AdminLogin({ signedInAs, onDone }: { signedInAs?: string; onDone: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const f = new FormData(e.currentTarget);
    try {
      await api("/api/auth/login", { body: { email: String(f.get("email")), password: String(f.get("password")) } });
      onDone();
    } catch (er) {
      setErr(er instanceof ApiError ? er.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Pad>
      <div className="grid max-w-sm gap-6">
        <h1 className="t-display-m">Admin <em className="font-normal italic">sign in.</em></h1>
        {signedInAs ? <p className="text-ink-muted">{signedInAs} doesn&rsquo;t have admin access.</p> : null}
        <form onSubmit={submit} className="grid gap-5">
          <div className="field"><label htmlFor="a-e">Email</label><input id="a-e" name="email" type="email" autoComplete="email" required /></div>
          <div className="field"><label htmlFor="a-p">Password</label><input id="a-p" name="password" type="password" autoComplete="current-password" required /></div>
          {err ? <p role="alert" className="border-l-2 border-terracotta pl-3 text-[0.9375rem]">{err}</p> : null}
          <button type="submit" disabled={busy} className="btn btn-primary-paper justify-self-start">{busy ? "Checking…" : "Sign in"}</button>
        </form>
      </div>
    </Pad>
  );
}

/* ── Overview ──────────────────────────────────────────────── */
interface Overview {
  financials: { grossRevenueInr: number; bookings: { confirmed: number; pending: number; paymentInitiated: number; cancelled: number; total: number } };
  leads: { total: number; joinedToday: number; joinedLast7Days: number };
  capacity: { totalSeats: number; seatsOccupied: number; capacityFilledPercent: number; packagesBreakdown: { slug: string; name: string; seatsTotal: number; seatsSold: number; seatsOnHold: number; percentFilled: number }[] };
  scoutsLeaderboard: { rank: number; name: string; referralCode: string | null; clicks: number; conversions: number }[];
  adminActionItems: { pendingRewardsToDisburse: number };
}

function Overview() {
  const [d, setD] = useState<Overview | null>(null);
  const [inq, setInq] = useState<Record<string, number>>({});
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<Overview>("/api/admin/overview").then(setD).catch((e) => setErr(e.message));
    api<{ newByKind: Record<string, number> }>("/api/admin/inquiries?limit=1").then((r) => setInq(r.newByKind)).catch(() => null);
  }, []);
  if (err) return <p role="alert">{err}</p>;
  if (!d) return <p className="text-ink-muted" role="status">Loading overview…</p>;
  const f = d.financials;
  const newInq = Object.values(inq).reduce((a, b) => a + b, 0);
  const packages = [...d.capacity.packagesBreakdown].sort((a, b) => b.percentFilled - a.percentFilled).slice(0, 8);
  return (
    <div className="grid gap-12">
      <div className="grid gap-px border border-paper-line bg-paper-line sm:grid-cols-2 lg:grid-cols-4">
        <Tile k="Confirmed revenue" v={rupees(f.grossRevenueInr)} sub={`${f.bookings.confirmed} confirmed bookings`} />
        <Tile k="Awaiting payment" v={String(f.bookings.pending + f.bookings.paymentInitiated)} sub={`${f.bookings.cancelled} cancelled · ${f.bookings.total} total`} />
        <Tile k="Seats filled" v={`${d.capacity.capacityFilledPercent}%`} sub={`${d.capacity.seatsOccupied} of ${d.capacity.totalSeats}`} />
        <Tile k="Explorer leads" v={String(d.leads.total)} sub={`${d.leads.joinedToday} today · ${d.leads.joinedLast7Days} this week`} />
      </div>
      <div className="grid gap-px border border-paper-line bg-paper-line sm:grid-cols-3">
        <Tile k="New inquiries" v={String(newInq)} sub={Object.entries(inq).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(" · ") || "none waiting"} />
        <Tile k="Rewards to pay" v={String(d.adminActionItems.pendingRewardsToDisburse)} sub="pending approval or payment" />
        <Tile k="Scouts on the board" v={String(d.scoutsLeaderboard.length)} sub="top five shown below" />
      </div>
      <div className="grid gap-12 lg:grid-cols-2">
        <section className="grid content-start gap-4">
          <h2 className="t-heading-m">Fullest departures</h2>
          <ul className="grid gap-4">
            {packages.map((p) => (
              <li key={p.slug} className="grid gap-1.5">
                <span className="flex justify-between gap-4 text-[0.875rem]"><span className="truncate">{p.name}</span><span className="tnum">{p.seatsSold}/{p.seatsTotal}{p.seatsOnHold ? ` · ${p.seatsOnHold} held` : ""}</span></span>
                <span className="block h-1.5 bg-paper-100"><span className="block h-1.5 bg-brass" style={{ width: `${p.percentFilled}%` }} /></span>
              </li>
            ))}
          </ul>
        </section>
        <section className="grid content-start gap-4">
          <h2 className="t-heading-m">Scout leaders</h2>
          <Table head={["#", "Scout", "Code", "Clicks", "Leads"]} rows={d.scoutsLeaderboard.map((s) => [String(s.rank), s.name, s.referralCode ?? "", String(s.clicks), String(s.conversions)])} empty="No Scouts yet." />
        </section>
      </div>
    </div>
  );
}

/* ── Bookings ──────────────────────────────────────────────── */
interface BookingRow { bookingNumber: string; status: string; travellers: number; leadName: string; leadEmail: string; leadPhone: string; totalAmount: number; referralCode: string | null; createdAt: string; package: { name: string } }
const BSTATUS = ["", "PENDING", "PAYMENT_INITIATED", "CONFIRMED", "CANCELLED", "EXPIRED", "COMPLETED"];

interface BookingGuest {
  fullName?: string;
  age?: number | string;
  gender?: string;
  isLead?: boolean;
}

interface BookingEmergencyContact {
  name?: string;
  phone?: string;
  relation?: string;
}

interface BookingPaymentItem {
  id: string;
  amount: number;
  currency: string;
  status: string;
  gatewayPaymentId: string | null;
  gatewayOrderId: string | null;
  paymentMethod: string | null;
  failureReason: string | null;
  createdAt: string;
}

interface BookingDetail {
  id: string;
  bookingNumber: string;
  status: string;
  travellers: number;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  totalAmount: number;
  referralCode: string | null;
  createdAt: string;
  confirmedAt: string | null;
  cancelledAt: string | null;
  expiresAt: string | null;
  package: {
    id: string;
    slug: string;
    name: string;
    destination: string;
    durationDays: number;
    durationNights: number;
    priceFrom: number;
    seatsAvailable: number;
    seatsTotal: number;
  };
  payments: BookingPaymentItem[];
  manifest: BookingGuest[];
  emergencyContact: BookingEmergencyContact | null;
  dietary: string | null;
  roomPreference: string;
  gstin: string | null;
  companyName: string | null;
  paymentChoice: string;
  payableAmount: number;
  adminNotes: string | null;
  inquiryId: string | null;
}

function Bookings({ superAdmin }: { superAdmin: boolean }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState<{ pages: number; total: number; bookings: BookingRow[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Expanded CRM state
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  const [detail, setDetail] = useState<BookingDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const load = useCallback(() => {
    const p = new URLSearchParams({ page: String(page), limit: "25" });
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    api<{ pages: number; total: number; bookings: BookingRow[] }>(`/api/admin/bookings?${p}`).then(setD).catch((e) => setMsg(e.message));
  }, [q, status, page]);
  useEffect(load, [load]);

  async function act(n: string, s: "CONFIRMED" | "CANCELLED" | "COMPLETED") {
    if (!window.confirm(`${s === "CANCELLED" ? "Cancel" : s === "CONFIRMED" ? "Confirm" : "Mark complete"} booking ${n}? ${s === "CANCELLED" ? "Seats will be released." : ""}`)) return;
    try {
      await api(`/api/admin/bookings/${encodeURIComponent(n)}`, { method: "PATCH", body: { status: s } });
      const statusText = `${n} → ${s.toLowerCase()}`;
      setMsg(statusText);
      toast.success(s === "CANCELLED" ? "Booking Cancelled" : s === "CONFIRMED" ? "Booking Confirmed" : "Booking Completed", { description: statusText });
      load();
      if (detail && detail.bookingNumber === n) {
        setDetail({ ...detail, status: s });
      }
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Failed";
      setMsg(msg);
      toast.error("Action Failed", { description: msg });
    }
  }

  async function selectRow(bn: string) {
    if (selectedBooking === bn) {
      setSelectedBooking(null);
      setDetail(null);
      return;
    }
    setSelectedBooking(bn);
    setLoadingDetail(true);
    try {
      const res = await api<{ booking: BookingDetail }>(`/api/admin/bookings/${encodeURIComponent(bn)}`);
      setDetail(res.booking);
      setNoteDraft(res.booking.adminNotes || "");
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Failed to load booking details");
    } finally {
      setLoadingDetail(false);
    }
  }

  async function saveBookingNote(bn: string) {
    setSavingNote(true);
    try {
      await api(`/api/admin/bookings/${encodeURIComponent(bn)}`, {
        method: "PATCH",
        body: { adminNotes: noteDraft },
      });
      setMsg(`Saved internal note for ${bn}`);
      toast.success("Internal Note Saved", { description: `Updated for ${bn}` });
      if (detail && detail.bookingNumber === bn) {
        setDetail({ ...detail, adminNotes: noteDraft });
      }
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Failed to save note";
      setMsg(msg);
      toast.error("Save Failed", { description: msg });
    } finally {
      setSavingNote(false);
    }
  }

  function copyManifest(b: BookingDetail) {
    const lines = [
      `==================================================`,
      `EXPEDITION PASSENGER MANIFEST — ONEX TRAVEL`,
      `Booking Ref: ${b.bookingNumber}`,
      `Expedition: ${b.package.name} (${b.package.durationDays}D / ${b.package.durationNights}N)`,
      `Destination: ${b.package.destination.toUpperCase()}`,
      `Lead Contact: ${b.leadName} | ${b.leadPhone} | ${b.leadEmail}`,
      `Party Size: ${b.travellers} Guests | Rooming: ${b.roomPreference === "single" ? "Single Room (Private Supplement)" : "Twin-share"}`,
      `Status: ${b.status} | Booking Date: ${when(b.createdAt)}`,
      `--------------------------------------------------`,
      `PASSENGER LIST:`,
      ...(b.manifest.length
        ? b.manifest.map((g, idx) => `${idx + 1}. ${g.fullName || "Guest"} — Age: ${g.age || "—"} | Gender: ${g.gender || "—"}${g.isLead ? " [Lead]" : ""}`)
        : [`1. ${b.leadName} — Lead Traveller`]),
      `--------------------------------------------------`,
      `EMERGENCY CONTACT:`,
      b.emergencyContact
        ? `${b.emergencyContact.name || "—"} (${b.emergencyContact.relation || "Contact"}) — Phone: ${b.emergencyContact.phone || "—"}`
        : `None provided on booking`,
      `--------------------------------------------------`,
      `DIETARY & MEDICAL FITNESS:`,
      `Dietary: ${b.dietary || "Standard"}`,
      `High-Altitude Declaration: Acknowledged`,
      `--------------------------------------------------`,
      `FINANCIAL & TAX:`,
      `Total Expedition Value: ${rupees(b.totalAmount)}`,
      `Payment Choice: ${b.paymentChoice === "deposit" ? "25% Holding Deposit" : "100% Full Payment"}`,
      b.gstin ? `Corporate B2B Invoice: ${b.companyName || "Company"} | GSTIN: ${b.gstin}` : `B2C Consumer Invoice (SAC 998552)`,
      `==================================================`,
    ].join("\n");

    navigator.clipboard.writeText(lines);
    setCopyFeedback("Copied manifest to clipboard!");
    toast.success("Passenger Manifest Copied", { description: `Copied manifest for ${b.bookingNumber}` });
    setTimeout(() => setCopyFeedback(null), 3500);
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="field w-64"><label htmlFor="bq">Search</label><input id="bq" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Name, email or number" /></div>
        <div className="field w-52"><label htmlFor="bs">Status</label><select id="bs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>{BSTATUS.map((s) => <option key={s} value={s}>{s ? s.replace("_", " ") : "All"}</option>)}</select></div>
        <a className="btn btn-ghost-paper" href="/api/admin/bookings/export">Export CSV</a>
      </div>
      {msg ? <p role="status" className="text-[0.875rem] text-ink-muted">{msg}</p> : null}
      {!d ? <p className="text-ink-muted">Loading…</p> : (
        <>
          <div className="overflow-x-auto border border-paper-line bg-paper-0">
            <table className="w-full min-w-[860px] text-left text-[0.875rem]">
              <thead className="border-b border-paper-line">
                <tr className="t-meta text-ink-muted">
                  {["Booking", "Trip", "Traveller", "Seats", "Total", "Status", "Scout", "Actions"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.bookings.map((b) => {
                  const isSelected = selectedBooking === b.bookingNumber;
                  return (
                    <Fragment key={b.bookingNumber}>
                      <tr
                        onClick={() => selectRow(b.bookingNumber)}
                        className={`border-b border-paper-line last:border-b-0 align-top cursor-pointer transition-colors ${
                          isSelected ? "bg-champagne/10 border-l-2 border-l-champagne" : "hover:bg-paper-50"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <span className="tnum font-[family-name:var(--font-mono)] font-semibold text-ink">{b.bookingNumber}</span>
                          <span className="block text-ink-muted">{when(b.createdAt)}</span>
                          <span className="mt-1 inline-block text-[0.6875rem] text-brass underline">
                            {isSelected ? "Hide details ▲" : "View manifest & ops ▼"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-ink">{b.package.name}</td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-ink">{b.leadName}</span>
                          <span className="block text-ink-muted">{b.leadEmail}</span>
                          <span className="block text-ink-muted">{b.leadPhone}</span>
                        </td>
                        <td className="px-4 py-3 tnum font-medium">{b.travellers}</td>
                        <td className="px-4 py-3 tnum font-medium">{rupees(b.totalAmount)}</td>
                        <td className="px-4 py-3"><Badge s={b.status} /></td>
                        <td className="px-4 py-3 text-ink-muted">{b.referralCode ?? "—"}</td>
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap gap-2">
                            {b.status !== "CONFIRMED" && b.status !== "COMPLETED" && b.status !== "CANCELLED" ? (
                              <button className="link-arrow !text-[0.6875rem]" onClick={() => act(b.bookingNumber, "CONFIRMED")}>
                                Confirm
                              </button>
                            ) : null}
                            {b.status === "CONFIRMED" ? (
                              <button className="link-arrow !text-[0.6875rem]" onClick={() => act(b.bookingNumber, "COMPLETED")}>
                                Complete
                              </button>
                            ) : null}
                            {b.status !== "CANCELLED" && b.status !== "COMPLETED" ? (
                              <button className="link-arrow !text-[0.6875rem] !text-[#a63a2c]" onClick={() => act(b.bookingNumber, "CANCELLED")}>
                                Cancel
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>

                      {isSelected && (
                        <tr className="border-b border-paper-line bg-paper-50/80">
                          <td colSpan={8} className="p-4 sm:p-6 lg:p-8">
                            {loadingDetail ? (
                              <p className="text-ink-muted py-4">Loading expedition operations data…</p>
                            ) : detail ? (
                              <div className="grid gap-6">
                                {/* Header bar with quick contact and actions */}
                                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-paper-line pb-4">
                                  <div className="flex flex-wrap items-center gap-3">
                                    <span className="font-[family-name:var(--font-mono)] font-bold text-[1.125rem] text-ink">{detail.bookingNumber}</span>
                                    <Badge s={detail.status} />
                                    <span className="rounded-full bg-paper-100 px-2.5 py-0.5 text-[0.75rem] font-medium text-ink-muted">
                                      {detail.travellers} {detail.travellers === 1 ? "Traveller" : "Travellers"}
                                    </span>
                                    <span className="rounded-full bg-champagne/15 px-2.5 py-0.5 text-[0.75rem] font-medium text-brass">
                                      {detail.roomPreference === "single" ? "Single Room Supplement" : "Twin-share"}
                                    </span>
                                    <span className="rounded-full bg-paper-100 px-2.5 py-0.5 text-[0.75rem] font-medium text-ink-muted">
                                      {detail.paymentChoice === "deposit" ? "25% Deposit Held" : "100% Paid in Full"}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => copyManifest(detail)}
                                      className="btn btn-primary-paper !min-h-9 !py-1 text-[0.75rem] gap-1.5"
                                    >
                                      <span>📋</span>
                                      <span>{copyFeedback || "Copy Passenger Manifest"}</span>
                                    </button>
                                    <a
                                      href={`https://wa.me/${detail.leadPhone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hello ${detail.leadName}, this is ONEX Travel regarding your upcoming expedition to ${detail.package.name} (Ref: ${detail.bookingNumber}). We are reviewing your manifest details.`)}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="btn btn-ghost-paper !min-h-9 !py-1 text-[0.75rem] gap-1"
                                    >
                                      <span>💬</span> WhatsApp
                                    </a>
                                    <a
                                      href={`tel:${detail.leadPhone}`}
                                      className="btn btn-ghost-paper !min-h-9 !py-1 text-[0.75rem]"
                                    >
                                      📞 Call {detail.leadPhone}
                                    </a>
                                    <a
                                      href={`mailto:${detail.leadEmail}?subject=ONEX Expedition: ${detail.package.name} (${detail.bookingNumber})`}
                                      className="btn btn-ghost-paper !min-h-9 !py-1 text-[0.75rem]"
                                    >
                                      ✉️ Email
                                    </a>
                                  </div>
                                </div>

                                {/* 3-Column Ops Grid */}
                                <div className="grid gap-6 lg:grid-cols-3">
                                  {/* Column 1: Passenger Manifest */}
                                  <div className="grid content-start gap-3 rounded-lg border border-paper-line bg-paper-0 p-4">
                                    <div className="flex items-center justify-between border-b border-paper-line pb-2">
                                      <h4 className="t-meta font-semibold text-ink">Passenger Manifest</h4>
                                      <span className="text-[0.75rem] text-ink-muted">Photo ID Matching</span>
                                    </div>
                                    <ul className="grid gap-2.5">
                                      {detail.manifest.length ? (
                                        detail.manifest.map((g, idx) => (
                                          <li key={idx} className="flex items-center justify-between border-b border-paper-line/60 pb-2 text-[0.8125rem] last:border-b-0 last:pb-0">
                                            <div>
                                              <span className="font-medium text-ink">{g.fullName || `Guest ${idx + 1}`}</span>
                                              {g.isLead && <span className="ml-1.5 rounded bg-paper-100 px-1 py-0.2 text-[0.6875rem] text-ink-muted">Lead</span>}
                                            </div>
                                            <div className="text-right text-ink-muted">
                                              <span>{g.age ? `${g.age} yrs` : "Age —"}</span> · <span className="capitalize">{g.gender || "—"}</span>
                                            </div>
                                          </li>
                                        ))
                                      ) : (
                                        <li className="text-[0.8125rem] text-ink-muted">
                                          <p className="font-medium text-ink">{detail.leadName}</p>
                                          <p>Primary lead traveller (co-traveller names pending check-in)</p>
                                        </li>
                                      )}
                                    </ul>
                                    <div className="mt-2 border-t border-paper-line pt-2 text-[0.75rem] text-ink-muted">
                                      <span className="font-medium text-ink">Rooming: </span>
                                      {detail.roomPreference === "single" ? "Private Single Room Supplement (+₹14,000)" : "Twin-share with travel partner (Included)"}
                                    </div>
                                  </div>

                                  {/* Column 2: Safety & Expedition Care */}
                                  <div className="grid content-start gap-3 rounded-lg border border-paper-line bg-paper-0 p-4">
                                    <div className="flex items-center justify-between border-b border-paper-line pb-2">
                                      <h4 className="t-meta font-semibold text-ink">Safety & Expedition Care</h4>
                                      <span className="text-[0.75rem] text-ok-paper">✓ Fitness Declared</span>
                                    </div>
                                    <div className="grid gap-2.5 text-[0.8125rem]">
                                      <div>
                                        <p className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">Emergency Contact</p>
                                        {detail.emergencyContact ? (
                                          <div className="mt-0.5">
                                            <p className="font-medium text-ink">
                                              {detail.emergencyContact.name} ({detail.emergencyContact.relation || "Contact"})
                                            </p>
                                            <a href={`tel:${detail.emergencyContact.phone}`} className="link-arrow !text-[0.75rem] mt-0.5">
                                              {detail.emergencyContact.phone}
                                            </a>
                                          </div>
                                        ) : (
                                          <p className="text-ink-muted italic">None recorded</p>
                                        )}
                                      </div>

                                      <div className="border-t border-paper-line/60 pt-2">
                                        <p className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">Dietary Requirements</p>
                                        <p className="font-medium text-ink mt-0.5">{detail.dietary || "Standard (No restrictions)"}</p>
                                      </div>

                                      <div className="border-t border-paper-line/60 pt-2">
                                        <p className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">Expedition Scope</p>
                                        <p className="text-ink mt-0.5">
                                          {detail.package.name} · {detail.package.durationDays} Days / {detail.package.durationNights} Nights
                                        </p>
                                        <p className="text-[0.75rem] text-ink-muted">Destination: {detail.package.destination}</p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Column 3: Billing & Tax Invoicing */}
                                  <div className="grid content-start gap-3 rounded-lg border border-paper-line bg-paper-0 p-4">
                                    <div className="flex items-center justify-between border-b border-paper-line pb-2">
                                      <h4 className="t-meta font-semibold text-ink">Billing & Tax Compliance</h4>
                                      <span className="text-[0.75rem] text-brass">GST SAC 998552</span>
                                    </div>
                                    <div className="grid gap-2 text-[0.8125rem]">
                                      <div className="flex justify-between">
                                        <span className="text-ink-muted">Total Expedition Value</span>
                                        <span className="font-semibold text-ink tnum">{rupees(detail.totalAmount)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-ink-muted">Payment Type</span>
                                        <span className="font-medium text-ink">{detail.paymentChoice === "deposit" ? "25% Deposit" : "100% Full Payment"}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-ink-muted">Deposit / Payable Amount</span>
                                        <span className="font-medium text-ink tnum">{rupees(detail.payableAmount)}</span>
                                      </div>
                                      {detail.paymentChoice === "deposit" && (
                                        <div className="flex justify-between border-t border-paper-line/60 pt-1 text-terracotta">
                                          <span>Balance Due (21 days prior)</span>
                                          <span className="font-semibold tnum">{rupees(Math.max(0, detail.totalAmount - detail.payableAmount))}</span>
                                        </div>
                                      )}
                                      <div className="border-t border-paper-line/60 pt-2 text-[0.75rem]">
                                        <p className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">Invoicing Structure</p>
                                        {detail.gstin ? (
                                          <div className="mt-0.5">
                                            <p className="font-medium text-ink">{detail.companyName || "Corporate Account"}</p>
                                            <p className="font-[family-name:var(--font-mono)] text-brass">GSTIN: {detail.gstin}</p>
                                          </div>
                                        ) : (
                                          <p className="text-ink-muted mt-0.5">B2C Retail Invoice (Inclusive of 5% GST under SAC 998552)</p>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Payment Gateway Audit Trail */}
                                <div className="rounded-lg border border-paper-line bg-paper-0 p-4">
                                  <div className="flex items-center justify-between border-b border-paper-line pb-2 mb-3">
                                    <h4 className="t-meta font-semibold text-ink">Payment Gateway Audit Trail</h4>
                                    <span className="text-[0.75rem] text-ink-muted">{detail.payments.length} Transaction Records</span>
                                  </div>
                                  {detail.payments.length ? (
                                    <div className="overflow-x-auto">
                                      <table className="w-full text-left text-[0.8125rem]">
                                        <thead>
                                          <tr className="border-b border-paper-line text-ink-muted text-[0.75rem]">
                                            <th className="py-2 pr-4">Amount</th>
                                            <th className="py-2 pr-4">Status</th>
                                            <th className="py-2 pr-4">Gateway Payment ID</th>
                                            <th className="py-2 pr-4">Order ID</th>
                                            <th className="py-2 pr-4">Method</th>
                                            <th className="py-2">Recorded At</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {detail.payments.map((p) => (
                                            <tr key={p.id} className="border-b border-paper-line/40 last:border-b-0">
                                              <td className="py-2 pr-4 font-semibold text-ink tnum">{rupees(p.amount)}</td>
                                              <td className="py-2 pr-4"><Badge s={p.status} /></td>
                                              <td className="py-2 pr-4 font-[family-name:var(--font-mono)] text-[0.75rem] text-ink-muted">{p.gatewayPaymentId || "—"}</td>
                                              <td className="py-2 pr-4 font-[family-name:var(--font-mono)] text-[0.75rem] text-ink-muted">{p.gatewayOrderId || "—"}</td>
                                              <td className="py-2 pr-4 uppercase text-[0.75rem]">{p.paymentMethod || "—"}</td>
                                              <td className="py-2 text-ink-muted text-[0.75rem]">{when(p.createdAt)}</td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : (
                                    <p className="text-[0.8125rem] text-ink-muted">No gateway transactions recorded yet for this reservation.</p>
                                  )}
                                </div>

                                {/* Concierge & Staff Notes + Status Actions */}
                                <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr] items-start">
                                  <div className="grid gap-2 rounded-lg border border-paper-line bg-paper-0 p-4">
                                    <label htmlFor={`notes-${detail.bookingNumber}`} className="t-meta font-semibold text-ink">
                                      Internal Concierge & Staff Notes
                                    </label>
                                    <textarea
                                      id={`notes-${detail.bookingNumber}`}
                                      rows={3}
                                      value={noteDraft}
                                      onChange={(e) => setNoteDraft(e.target.value)}
                                      placeholder="Log guest preferences, hotel room allocations, inner-line permit status, or phone call notes…"
                                      className="border border-paper-line bg-paper-50 p-2.5 text-[0.875rem]"
                                    />
                                    <div className="flex items-center justify-between">
                                      <button
                                        type="button"
                                        disabled={savingNote || noteDraft === (detail.adminNotes || "")}
                                        onClick={() => saveBookingNote(detail.bookingNumber)}
                                        className="btn btn-primary-paper !min-h-9 !py-1 text-[0.75rem] justify-self-start"
                                      >
                                        {savingNote ? "Saving…" : "Save Staff Note"}
                                      </button>
                                      {detail.adminNotes && (
                                        <span className="text-[0.75rem] text-ink-muted">Last note saved</span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="grid gap-2.5 rounded-lg border border-paper-line bg-paper-0 p-4">
                                    <h4 className="t-meta font-semibold text-ink">Expedition Status Lifecycle</h4>
                                    <p className="text-[0.75rem] text-ink-muted">
                                      Updating status will automatically update available seat inventory in the booking ledger.
                                    </p>
                                    <div className="flex flex-wrap gap-2 pt-1">
                                      {detail.status !== "CONFIRMED" && detail.status !== "COMPLETED" && detail.status !== "CANCELLED" && (
                                        <button
                                          type="button"
                                          className="btn btn-primary-paper !min-h-9 !py-1 text-[0.75rem]"
                                          onClick={() => act(detail.bookingNumber, "CONFIRMED")}
                                        >
                                          Confirm Booking
                                        </button>
                                      )}
                                      {detail.status === "CONFIRMED" && (
                                        <button
                                          type="button"
                                          className="btn btn-ghost-paper !min-h-9 !py-1 text-[0.75rem]"
                                          onClick={() => act(detail.bookingNumber, "COMPLETED")}
                                        >
                                          Mark Expedition Completed
                                        </button>
                                      )}
                                      {detail.status !== "CANCELLED" && detail.status !== "COMPLETED" && (
                                        <button
                                          type="button"
                                          className="btn btn-ghost-paper !min-h-9 !py-1 text-[0.75rem] !text-[#a63a2c]"
                                          onClick={() => act(detail.bookingNumber, "CANCELLED")}
                                        >
                                          Cancel Booking (Restore Seats)
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <p className="text-ink-muted py-4">Failed to load booking details.</p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {!d.bookings.length ? <tr><td colSpan={8} className="px-4 py-8 text-center text-ink-muted">No bookings match.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={d.pages} total={d.total} onPage={setPage} />
          {!superAdmin ? <p className="text-[0.8125rem] text-ink-muted">Payment details are visible to Super admins only.</p> : null}
        </>
      )}
    </div>
  );
}

/* ── Support Tickets & Live Concierge CRM ──────────────────── */
interface AdminTicketRow {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  subject: string;
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "WAITING_ON_CUSTOMER" | "RESOLVED" | "CLOSED";
  bookingNumber: string | null;
  bookingTripName: string | null;
  assignedTo: string | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  lastMessage: {
    senderRole: string;
    senderName: string;
    message: string;
    createdAt: string;
    isInternalNote: boolean;
  } | null;
}

interface AdminTicketDetail {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  subject: string;
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "WAITING_ON_CUSTOMER" | "RESOLVED" | "CLOSED";
  bookingNumber?: string | null;
  assignedTo: string | null;
  resolutionNotes: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  booking: {
    id?: string;
    bookingNumber: string;
    status?: string;
    travellers?: number;
    leadName?: string;
    leadEmail?: string;
    leadPhone?: string;
    totalAmount?: number;
    packageName?: string;
    destination?: string;
    duration?: string;
    createdAt?: string;
    manifest?: unknown;
    emergencyContact?: unknown;
    dietary?: string | null;
    roomPreference?: string | null;
  } | null;
  messages: {
    id: string;
    senderRole: "CUSTOMER" | "CONCIERGE" | "SYSTEM";
    senderName: string;
    senderEmail?: string | null;
    message: string;
    isInternalNote: boolean;
    createdAt: string;
  }[];
}

const TICKET_CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "GENERAL_CONCIERGE", label: "General Concierge" },
  { value: "BOOKING_MODIFICATION", label: "Booking Modification" },
  { value: "TRANSIT_AND_PICKUP", label: "Transit & Pickup" },
  { value: "STAY_AND_HOTEL", label: "Stay & Hotel" },
  { value: "PAYMENT_AND_INVOICE", label: "Payment & Tax Invoice" },
  { value: "CANCELLATION_REFUND", label: "Cancellation & Refund" },
  { value: "ON_TRIP_EMERGENCY", label: "On-Trip Emergency" },
];

const TICKET_STATUSES = ["", "OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"];
const TICKET_PRIORITIES = ["", "URGENT", "HIGH", "MEDIUM", "LOW"];

function SupportTickets() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  const [d, setD] = useState<{
    total: number;
    pages: number;
    stats: { open: number; urgent: number; inProgress: number; resolvedToday: number };
    tickets: AdminTicketRow[];
  } | null>(null);

  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminTicketDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Reply state
  const [replyText, setReplyText] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [replyStatusTransition, setReplyStatusTransition] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Status/priority update state
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    const p = new URLSearchParams({ page: String(page), limit: "25" });
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    if (priority) p.set("priority", priority);
    if (category) p.set("category", category);

    api<{
      total: number;
      pages: number;
      stats: { open: number; urgent: number; inProgress: number; resolvedToday: number };
      tickets: AdminTicketRow[];
    }>(`/api/admin/tickets?${p}`)
      .then(setD)
      .catch((e) => setMsg(e.message));
  }, [q, status, priority, category, page]);

  useEffect(load, [load]);

  // Load ticket details & chat history
  async function selectTicket(tn: string) {
    if (selectedTicket === tn) {
      setSelectedTicket(null);
      setDetail(null);
      return;
    }

    setSelectedTicket(tn);
    setLoadingDetail(true);
    try {
      const res = await api<{ ticket: AdminTicketDetail }>(`/api/admin/tickets/${encodeURIComponent(tn)}`);
      setDetail(res.ticket);
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Failed to load ticket details");
    } finally {
      setLoadingDetail(false);
    }
  }

  // Update status or priority
  async function patchTicket(tn: string, updates: { status?: string; priority?: string; resolutionNotes?: string; assignedTo?: string }) {
    setUpdatingStatus(true);
    try {
      const res = await api<{ ticketNumber: string; status: string; priority: string; closedAt?: string }>(
        `/api/admin/tickets/${encodeURIComponent(tn)}`,
        { method: "PATCH", body: updates }
      );
      setMsg(`Ticket ${tn} updated.`);
      load();
      if (detail && detail.ticketNumber === tn) {
        setDetail({
          ...detail,
          status: (res.status as AdminTicketDetail["status"]) || detail.status,
          priority: (res.priority as AdminTicketDetail["priority"]) || detail.priority,
          closedAt: res.closedAt || detail.closedAt,
        });
      }
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Failed to update ticket.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  // Send reply or internal note
  async function sendReply(e: FormEvent) {
    e.preventDefault();
    if (!detail || !replyText.trim() || sendingReply) return;

    setSendingReply(true);
    try {
      const newMsg = await api<{
        id: string;
        senderRole: "CUSTOMER" | "CONCIERGE" | "SYSTEM";
        senderName: string;
        message: string;
        isInternalNote: boolean;
        createdAt: string;
        ticketStatus: AdminTicketDetail["status"];
      }>(`/api/admin/tickets/${encodeURIComponent(detail.ticketNumber)}/messages`, {
        body: {
          message: replyText.trim(),
          isInternalNote,
          newStatus: replyStatusTransition || undefined,
        },
      });

      setDetail((prev) =>
        prev
          ? {
              ...prev,
              status: newMsg.ticketStatus || prev.status,
              messages: [...prev.messages, newMsg],
            }
          : null
      );
      setReplyText("");
      setMsg(isInternalNote ? "Saved internal staff note." : "Dispatched response to traveller.");
      load();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Failed to deliver message.");
    } finally {
      setSendingReply(false);
    }
  }

  // Close ticket
  async function closeTicket(tn: string) {
    const reason = window.prompt("Enter resolution summary / closing notes:", "Inquiry addressed and verified with traveller.");
    if (reason === null) return;
    await patchTicket(tn, { status: "CLOSED", resolutionNotes: reason });
  }

  return (
    <div className="grid gap-6">
      {/* 4 Metric Tiles */}
      {d?.stats && (
        <div className="grid grid-cols-2 gap-px border border-paper-line bg-paper-line sm:grid-cols-4">
          <Tile k="Open Tickets" v={String(d.stats.open)} sub="Awaiting initial response" />
          <Tile k="Urgent / High" v={String(d.stats.urgent)} sub="Active travel disruptions" />
          <Tile k="In Progress" v={String(d.stats.inProgress)} sub="Ongoing concierge threads" />
          <Tile k="Resolved Today" v={String(d.stats.resolvedToday)} sub="Successfully addressed" />
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-end gap-3.5">
        <div className="field w-64">
          <label htmlFor="tq">Search Tickets</label>
          <input
            id="tq"
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Name, email, ticket or booking #"
          />
        </div>
        <div className="field w-44">
          <label htmlFor="ts">Status</label>
          <select id="ts" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>{s ? s.replace(/_/g, " ") : "All Statuses"}</option>
            ))}
          </select>
        </div>
        <div className="field w-40">
          <label htmlFor="tp">Priority</label>
          <select id="tp" value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }}>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>{p ? `${p} Priority` : "All Priorities"}</option>
            ))}
          </select>
        </div>
        <div className="field w-56">
          <label htmlFor="tc">Category</label>
          <select id="tc" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
        {(q || status || priority || category) && (
          <button
            type="button"
            onClick={() => { setQ(""); setStatus(""); setPriority(""); setCategory(""); setPage(1); }}
            className="chip chip--paper self-end h-10 px-3 text-[0.8125rem]"
          >
            Clear Filters
          </button>
        )}
      </div>

      {msg && <p role="status" className="text-[0.875rem] text-ink-muted">{msg}</p>}

      {!d ? (
        <p className="text-ink-muted">Loading tickets…</p>
      ) : (
        <>
          <div className="overflow-x-auto border border-paper-line bg-paper-0">
            <table className="w-full min-w-[960px] text-left text-[0.875rem]">
              <thead className="border-b border-paper-line">
                <tr className="t-meta text-ink-muted">
                  {["Ticket #", "Customer", "Linked Booking", "Category & Priority", "Status", "Latest Message", "Created", "Action"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.tickets.map((t) => {
                  const isSelected = selectedTicket === t.ticketNumber;
                  return (
                    <Fragment key={t.ticketNumber}>
                      <tr
                        onClick={() => selectTicket(t.ticketNumber)}
                        className={`cursor-pointer border-b border-paper-line last:border-b-0 transition-colors ${
                          isSelected ? "bg-paper-100 font-medium" : "hover:bg-paper-50"
                        }`}
                      >
                        <td className="px-4 py-3 font-[family-name:var(--font-mono)] font-semibold text-ink">
                          {t.ticketNumber}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold block text-ink">{t.customerName}</span>
                          <span className="text-[0.75rem] text-ink-muted block">{t.customerEmail}</span>
                        </td>
                        <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-[0.8125rem]">
                          {t.bookingNumber ? (
                            <span className="text-brass font-medium">
                              {t.bookingNumber}
                              {t.bookingTripName ? <span className="block text-[0.6875rem] text-ink-muted font-sans truncate max-w-[150px]">{t.bookingTripName}</span> : null}
                            </span>
                          ) : (
                            <span className="text-ink-muted italic">General Inquiry</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-[0.8125rem] text-ink block">{t.category.replace(/_/g, " ")}</span>
                          <span className={`text-[0.6875rem] font-semibold uppercase ${
                            t.priority === "URGENT" ? "text-terracotta" : t.priority === "HIGH" ? "text-brass" : "text-ink-muted"
                          }`}>
                            {t.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge s={t.status} />
                        </td>
                        <td className="px-4 py-3 text-[0.8125rem] text-ink-muted max-w-[240px] truncate">
                          {t.lastMessage ? (
                            <span>
                              <strong>{t.lastMessage.senderRole === "CUSTOMER" ? "Customer" : "Concierge"}: </strong>
                              {t.lastMessage.message}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 text-[0.75rem] text-ink-muted whitespace-nowrap">
                          {when(t.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); selectTicket(t.ticketNumber); }}
                            className="btn btn-ghost-paper !min-h-8 !px-3 !text-[0.75rem]"
                          >
                            {isSelected ? "Close Drawer" : "Open Chat"}
                          </button>
                        </td>
                      </tr>

                      {/* Expandable Concierge Drawer & Live Chat View */}
                      {isSelected && (
                        <tr className="bg-paper-50 border-b border-paper-line">
                          <td colSpan={8} className="p-4 sm:p-6">
                            {loadingDetail ? (
                              <p className="text-ink-muted py-6 text-center">Loading ticket conversation & booking data…</p>
                            ) : detail ? (
                              <div className="grid gap-6 lg:grid-cols-[340px_1fr] bg-white border border-paper-line p-5 sm:p-7 shadow-xs">
                                {/* Left Column: Customer Profile & Expedition Context */}
                                <div className="grid content-start gap-4 border-r border-paper-line/80 pr-5">
                                  <div>
                                    <span className="t-meta text-brass">Customer Profile</span>
                                    <h3 className="font-semibold text-[1.125rem] text-ink mt-0.5">{detail.customerName}</h3>
                                    <p className="text-[0.8125rem] text-ink-muted">{detail.customerEmail}</p>
                                    {detail.customerPhone && (
                                      <p className="font-[family-name:var(--font-mono)] text-[0.8125rem] text-ink mt-0.5">{detail.customerPhone}</p>
                                    )}
                                  </div>

                                  {/* Direct Contact Actions: WhatsApp & Phone */}
                                  <div className="flex flex-wrap gap-2 pt-1 border-t border-paper-line/60">
                                    {detail.customerPhone ? (
                                      <>
                                        <a
                                          href={`https://wa.me/${detail.customerPhone.replace(/\D/g, "")}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="btn btn-ghost-paper !min-h-8 !px-2.5 !text-[0.75rem] !text-ok-paper border-ok-paper/40"
                                        >
                                          WhatsApp Chat →
                                        </a>
                                        <a
                                          href={`tel:${detail.customerPhone}`}
                                          className="btn btn-ghost-paper !min-h-8 !px-2.5 !text-[0.75rem]"
                                        >
                                          Call Customer
                                        </a>
                                      </>
                                    ) : null}
                                    <a
                                      href={`mailto:${detail.customerEmail}?subject=Re:%20[${detail.ticketNumber}]%20${encodeURIComponent(detail.subject)}`}
                                      className="btn btn-ghost-paper !min-h-8 !px-2.5 !text-[0.75rem]"
                                    >
                                      Email Direct
                                    </a>
                                  </div>

                                  {/* Linked Expedition Context */}
                                  <div className="border-t border-paper-line/60 pt-3 text-[0.8125rem] grid gap-1.5">
                                    <span className="t-meta text-ink-muted">Expedition Booking</span>
                                    {detail.booking ? (
                                      <div className="rounded border border-paper-line bg-paper-50 p-3 grid gap-1">
                                        <div className="flex items-center justify-between">
                                          <span className="font-[family-name:var(--font-mono)] font-semibold text-brass">
                                            {detail.booking.bookingNumber}
                                          </span>
                                          <Badge s={detail.booking.status || "CONFIRMED"} />
                                        </div>
                                        <p className="font-medium text-ink">{detail.booking.packageName}</p>
                                        <p className="text-[0.75rem] text-ink-muted">
                                          Party: {detail.booking.travellers} Travellers · {detail.booking.totalAmount ? rupees(detail.booking.totalAmount) : ""}
                                        </p>
                                        {detail.booking.dietary && (
                                          <p className="text-[0.75rem] text-ink">Diet: {detail.booking.dietary}</p>
                                        )}
                                      </div>
                                    ) : detail.bookingNumber ? (
                                      <p className="font-[family-name:var(--font-mono)] text-brass font-medium">{detail.bookingNumber}</p>
                                    ) : (
                                      <p className="text-ink-muted italic">No booking tied to this ticket</p>
                                    )}
                                  </div>

                                  {/* Ticket Management Controls */}
                                  <div className="border-t border-paper-line/60 pt-3 grid gap-3 text-[0.8125rem]">
                                    <span className="t-meta text-ink-muted">Concierge Status Actions</span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {detail.status !== "IN_PROGRESS" && (
                                        <button
                                          type="button"
                                          disabled={updatingStatus}
                                          onClick={() => patchTicket(detail.ticketNumber, { status: "IN_PROGRESS" })}
                                          className="chip chip--paper !text-[0.75rem]"
                                        >
                                          Mark In Progress
                                        </button>
                                      )}
                                      {detail.status !== "WAITING_ON_CUSTOMER" && (
                                        <button
                                          type="button"
                                          disabled={updatingStatus}
                                          onClick={() => patchTicket(detail.ticketNumber, { status: "WAITING_ON_CUSTOMER" })}
                                          className="chip chip--paper !text-[0.75rem]"
                                        >
                                          Waiting on Customer
                                        </button>
                                      )}
                                      {detail.status !== "RESOLVED" && (
                                        <button
                                          type="button"
                                          disabled={updatingStatus}
                                          onClick={() => patchTicket(detail.ticketNumber, { status: "RESOLVED" })}
                                          className="chip chip--paper !text-[0.75rem] text-ok-paper"
                                        >
                                          Mark Resolved
                                        </button>
                                      )}
                                      {detail.status !== "CLOSED" && (
                                        <button
                                          type="button"
                                          disabled={updatingStatus}
                                          onClick={() => closeTicket(detail.ticketNumber)}
                                          className="chip chip--paper !text-[0.75rem] text-terracotta"
                                        >
                                          Close Ticket
                                        </button>
                                      )}
                                    </div>

                                    {/* Priority selector */}
                                    <div className="field mt-1">
                                      <label>Priority</label>
                                      <select
                                        value={detail.priority}
                                        onChange={(e) => patchTicket(detail.ticketNumber, { priority: e.target.value })}
                                        className="!py-1.5 text-[0.8125rem]"
                                      >
                                        <option value="LOW">Low</option>
                                        <option value="MEDIUM">Medium</option>
                                        <option value="HIGH">High</option>
                                        <option value="URGENT">Urgent (SOS)</option>
                                      </select>
                                    </div>

                                    {/* Public Tracker Link */}
                                    <div className="pt-2">
                                      <a
                                        href={`/support/${encodeURIComponent(detail.ticketNumber)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="link-arrow !text-[0.75rem]"
                                      >
                                        Open Customer Live Chat View ↗
                                      </a>
                                    </div>
                                  </div>
                                </div>

                                {/* Right Column: Threaded Messages & Staff Reply Box */}
                                <div className="flex flex-col min-h-[480px]">
                                  {/* Subject Bar */}
                                  <div className="border-b border-paper-line/80 pb-3 mb-4">
                                    <h4 className="font-semibold text-ink text-[1rem]">{detail.subject}</h4>
                                    <p className="text-[0.75rem] text-ink-muted">
                                      Category: {detail.category.replace(/_/g, " ")} · Status: <strong>{detail.status.replace(/_/g, " ")}</strong>
                                    </p>
                                  </div>

                                  {/* Message Thread */}
                                  <div className="flex-1 space-y-3.5 overflow-y-auto max-h-[420px] pr-2">
                                    {detail.messages.map((m) => {
                                      if (m.senderRole === "SYSTEM") {
                                        return (
                                          <div key={m.id} className="flex justify-center my-2">
                                            <span className="rounded-full bg-paper-100 px-3 py-0.5 text-[0.6875rem] text-ink-muted uppercase">
                                              {m.message} · {when(m.createdAt)}
                                            </span>
                                          </div>
                                        );
                                      }

                                      if (m.isInternalNote) {
                                        return (
                                          <div key={m.id} className="rounded-md border border-warn-paper/40 bg-warn-paper/10 p-3.5 text-[0.875rem]">
                                            <div className="flex items-center justify-between text-[0.75rem] font-semibold text-warn-paper mb-1">
                                              <span>🔒 Internal Staff Note ({m.senderName})</span>
                                              <span>{when(m.createdAt)}</span>
                                            </div>
                                            <p className="text-ink whitespace-pre-wrap">{m.message}</p>
                                          </div>
                                        );
                                      }

                                      const isCustomer = m.senderRole === "CUSTOMER";

                                      return (
                                        <div
                                          key={m.id}
                                          className={`flex flex-col ${isCustomer ? "items-start" : "items-end"}`}
                                        >
                                          <div className="flex items-center gap-2 mb-1 text-[0.75rem] text-ink-muted">
                                            <span className="font-semibold text-ink">
                                              {isCustomer ? `${m.senderName} (Traveller)` : `${m.senderName} (Concierge)`}
                                            </span>
                                            <span>·</span>
                                            <span>{when(m.createdAt)}</span>
                                          </div>

                                          <div
                                            className={`max-w-xl rounded-lg p-3.5 text-[0.875rem] leading-relaxed whitespace-pre-wrap ${
                                              isCustomer
                                                ? "bg-paper-50 border border-paper-line text-ink rounded-tl-none"
                                                : "bg-night-900 border border-night-line text-ivory rounded-tr-none"
                                            }`}
                                          >
                                            {m.message}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {/* Reply & Internal Note Form */}
                                  <form onSubmit={sendReply} className="mt-4 border-t border-paper-line pt-4 grid gap-3">
                                    <div className="flex flex-wrap items-center justify-between gap-3 text-[0.8125rem]">
                                      {/* Toggle Reply vs Staff Note */}
                                      <div className="flex items-center gap-4">
                                        <label className="flex items-center gap-1.5 cursor-pointer font-medium text-ink">
                                          <input
                                            type="radio"
                                            name="noteMode"
                                            checked={!isInternalNote}
                                            onChange={() => setIsInternalNote(false)}
                                            className="accent-brass"
                                          />
                                          <span>Reply to Traveller (Sends Email)</span>
                                        </label>
                                        <label className="flex items-center gap-1.5 cursor-pointer font-medium text-warn-paper">
                                          <input
                                            type="radio"
                                            name="noteMode"
                                            checked={isInternalNote}
                                            onChange={() => setIsInternalNote(true)}
                                            className="accent-warn-paper"
                                          />
                                          <span>🔒 Staff Note (Private)</span>
                                        </label>
                                      </div>

                                      {/* Status transition on send */}
                                      <div className="flex items-center gap-2">
                                        <span className="text-ink-muted text-[0.75rem]">On send:</span>
                                        <select
                                          value={replyStatusTransition}
                                          onChange={(e) => setReplyStatusTransition(e.target.value)}
                                          className="text-[0.75rem] !py-1"
                                        >
                                          <option value="">Keep status</option>
                                          <option value="WAITING_ON_CUSTOMER">Set to Waiting on Customer</option>
                                          <option value="IN_PROGRESS">Set to In Progress</option>
                                          <option value="RESOLVED">Set to Resolved</option>
                                        </select>
                                      </div>
                                    </div>

                                    <textarea
                                      rows={3}
                                      required
                                      placeholder={
                                        isInternalNote
                                          ? "Add internal notes, airport contact log, hotel coordination notes…"
                                          : "Type message to send directly to traveller (triggers instant email alert)…"
                                      }
                                      value={replyText}
                                      onChange={(e) => setReplyText(e.target.value)}
                                      className={`w-full rounded-md border p-3 text-[0.875rem] leading-relaxed focus:outline-none ${
                                        isInternalNote
                                          ? "border-warn-paper/50 bg-warn-paper/5 text-ink"
                                          : "border-paper-line bg-paper-0 text-ink focus:border-ink"
                                      }`}
                                    />

                                    <div className="flex justify-end gap-2">
                                      <button
                                        type="submit"
                                        disabled={sendingReply || !replyText.trim()}
                                        className={`btn !min-h-9 !px-5 !text-[0.8125rem] ${
                                          isInternalNote ? "btn-ghost-paper border-warn-paper text-warn-paper" : "btn-primary-paper"
                                        }`}
                                      >
                                        {sendingReply
                                          ? "Sending…"
                                          : isInternalNote
                                          ? "Save Internal Note"
                                          : "Send Response to Traveller →"}
                                      </button>
                                    </div>
                                  </form>
                                </div>
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {!d.tickets.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-ink-muted">
                      No support tickets match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={d.pages} total={d.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}

/* ── Inquiries (partners, scouts, leads, trip questions) ───── */
interface Inquiry { id: string; kind: "LEAD" | "TRIP" | "PARTNER" | "SCOUT"; status: string; name: string; email: string | null; phone: string | null; subject: string | null; payload: Record<string, unknown> | null; referralCode: string | null; adminNotes: string | null; createdAt: string }
const KINDS: [string, string][] = [["", "All"], ["PARTNER", "Partners"], ["SCOUT", "Scout applications"], ["TRIP", "Trip enquiries"], ["LEAD", "Leads"]];
const ISTATUS = ["NEW", "CONTACTED", "APPROVED", "DECLINED", "ARCHIVED"];

function Inquiries() {
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("NEW");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState<{ pages: number; total: number; items: Inquiry[] } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [made, setMade] = useState<{ name: string; email: string; referralCode: string; referralUrl: string; temporaryPassword: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    const p = new URLSearchParams({ page: String(page), limit: "25" });
    if (kind) p.set("kind", kind);
    if (status) p.set("status", status);
    if (q) p.set("q", q);
    api<{ pages: number; total: number; items: Inquiry[] }>(`/api/admin/inquiries?${p}`).then(setD).catch((e) => setMsg(e.message));
  }, [kind, status, q, page]);
  useEffect(load, [load]);

  async function patch(id: string, body: { status?: string; adminNotes?: string }) {
    try {
      await api(`/api/admin/inquiries/${id}`, { method: "PATCH", body });
      toast.success("Inquiry Updated", { description: body.status ? `Status changed to ${body.status}` : "Notes saved." });
      load();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Failed";
      setMsg(msg);
      toast.error("Inquiry Update Failed", { description: msg });
    }
  }

  async function makeScout(i: Inquiry) {
    if (!i.email) {
      toast.error("Missing Email", { description: "This application has no email address." });
      return setMsg("This application has no email.");
    }
    try {
      const r = await api<NonNullable<typeof made>>("/api/admin/scouts/create", { body: { name: i.name, email: i.email, phone: i.phone ?? undefined, cohort: "2026-cohort-1" } });
      setMade(r);
      toast.success("Scout Account Created", { description: `${r.name} (${r.referralCode})` });
      await patch(i.id, { status: "APPROVED", adminNotes: `Scout account created (${r.referralCode}).` });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Failed";
      setMsg(msg);
      toast.error("Scout Creation Failed", { description: msg });
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kind">{KINDS.map(([k, l]) => <button key={k} type="button" className="chip chip--paper" aria-pressed={kind === k} onClick={() => { setKind(k); setPage(1); }}>{l}</button>)}</div>
        <div className="field w-44"><label htmlFor="is">Status</label><select id="is" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All</option>{ISTATUS.map((s) => <option key={s}>{s}</option>)}</select></div>
        <div className="field w-56"><label htmlFor="iq">Search</label><input id="iq" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      </div>
      {msg ? <p role="status" className="text-[0.875rem] text-ink-muted">{msg}</p> : null}

      {made ? (
        <div role="status" className="grid gap-3 border border-ok-paper/50 bg-paper-0 p-5">
          <p className="font-semibold">Scout account created for {made.name}.</p>
          <p className="text-[0.875rem] text-ink-muted">Send them this now. The temporary password is shown only once.</p>
          <dl className="grid gap-1 font-[family-name:var(--font-mono)] text-[0.875rem]">
            <div>Email: {made.email}</div>
            <div>Temporary password: <strong>{made.temporaryPassword}</strong></div>
            <div>Link: {made.referralUrl || `/r/${made.referralCode}`}</div>
          </dl>
          <button className="link-arrow justify-self-start" onClick={() => setMade(null)}>Done</button>
        </div>
      ) : null}

      {!d ? <p className="text-ink-muted">Loading…</p> : (
        <>
          <ul className="border-t border-paper-line">
            {d.items.map((i) => (
              <li key={i.id} className="border-b border-paper-line">
                <button type="button" onClick={() => setOpen(open === i.id ? null : i.id)} aria-expanded={open === i.id} className="grid w-full grid-cols-[90px_1fr_auto] items-baseline gap-4 py-4 text-left">
                  <span className="t-meta text-brass">{i.kind}</span>
                  <span><strong className="font-semibold">{i.name}</strong>{i.subject ? <span className="text-ink-muted"> · {i.subject}</span> : null}<span className="block text-[0.8125rem] text-ink-muted">{i.email ?? ""} {i.phone ?? ""}</span></span>
                  <span className="flex items-center gap-3"><Badge s={i.status} /><span className="t-meta hidden text-ink-muted sm:block">{when(i.createdAt)}</span></span>
                </button>
                {open === i.id ? (
                  <div className="grid gap-5 bg-paper-0 p-5">
                    {i.payload && Object.keys(i.payload).length ? (
                      <dl className="grid gap-3 sm:grid-cols-2">{Object.entries(i.payload).map(([k, v]) => <div key={k}><dt className="t-meta text-ink-muted">{k}</dt><dd className="whitespace-pre-wrap text-[0.9375rem]">{String(v)}</dd></div>)}</dl>
                    ) : null}
                    {i.referralCode ? <p className="text-[0.875rem] text-ink-muted">Credited to Scout code <code>{i.referralCode}</code></p> : null}
                    <div className="flex flex-wrap gap-2">
                      {ISTATUS.filter((s) => s !== i.status).map((s) => <button key={s} className="chip chip--paper" onClick={() => patch(i.id, { status: s })}>{s.toLowerCase()}</button>)}
                      {i.kind === "SCOUT" && i.status !== "APPROVED" ? <button className="btn btn-primary-paper !min-h-9 !px-4 !text-[0.75rem]" onClick={() => makeScout(i)}>Approve and create Scout account</button> : null}
                    </div>
                    <NoteBox initial={i.adminNotes ?? ""} onSave={(t) => patch(i.id, { adminNotes: t })} />
                  </div>
                ) : null}
              </li>
            ))}
            {!d.items.length ? <li className="py-10 text-center text-ink-muted">Nothing here.</li> : null}
          </ul>
          <Pager page={page} pages={d.pages} total={d.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}

function NoteBox({ initial, onSave }: { initial: string; onSave: (t: string) => void }) {
  const [t, setT] = useState(initial);
  return (
    <div className="grid gap-2 sm:max-w-xl">
      <label className="t-meta text-ink-muted" htmlFor="nb">Internal note</label>
      <textarea id="nb" value={t} onChange={(e) => setT(e.target.value)} rows={2} className="border border-paper-line bg-paper-50 p-3 text-[0.9375rem]" />
      <button className="link-arrow justify-self-start" disabled={t === initial} onClick={() => onSave(t)}>Save note</button>
    </div>
  );
}

/* ── Scouts ────────────────────────────────────────────────── */
interface ScoutRow { id: string; cohort: string | null; onboardedAt: string | null; totalReferrals: number; totalConverted: number; user: { name: string | null; email: string; phone: string | null }; referralLink: { code: string; clicks: number } | null; rewards: { id: string; status: string; data: { type?: string; title?: string } }[] }

function Scouts() {
  const [d, setD] = useState<{ total: number; pages: number; scouts: ScoutRow[] } | null>(null);
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const [made, setMade] = useState<{ email: string; temporaryPassword: string; referralCode: string } | null>(null);
  const [grant, setGrant] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ total: number; pages: number; scouts: ScoutRow[] }>(`/api/admin/scouts?page=${page}&limit=25`)
      .then(setD)
      .catch((e) => setMsg(e.message));
  }, [page]);
  useEffect(load, [load]);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const r = await api<NonNullable<typeof made>>("/api/admin/scouts/create", { body: { name: f.get("name"), email: f.get("email"), phone: f.get("phone") || undefined, cohort: f.get("cohort") || undefined } });
      setMade(r);
      (e.target as HTMLFormElement).reset();
      load();
    } catch (er) {
      setMsg(er instanceof ApiError ? er.message : "Failed");
    }
  }
  async function giveReward(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/api/admin/scouts/${id}/rewards`, { body: { data: { type: f.get("type"), title: f.get("title"), notes: f.get("notes") || undefined, amount: f.get("amount") ? Number(f.get("amount")) : undefined }, status: "PENDING" } });
      setGrant(null);
      toast.success("Reward Points Awarded", { description: "Points added to scout balance." });
      load();
    } catch (er) {
      const msg = er instanceof ApiError ? er.message : "Failed";
      setMsg(msg);
      toast.error("Awarding Failed", { description: msg });
    }
  }
  async function setReward(id: string, status: string) {
    try {
      await api(`/api/admin/rewards/${id}`, { method: "PATCH", body: { status } });
      toast.success("Reward Status Updated", { description: `Status changed to ${status}.` });
      load();
    } catch (er) {
      const msg = er instanceof ApiError ? er.message : "Failed";
      setMsg(msg);
      toast.error("Reward Update Failed", { description: msg });
    }
  }

  return (
    <div className="grid gap-10">
      <section className="grid gap-4 border border-paper-line bg-paper-0 p-6">
        <h2 className="t-heading-m">Add a Scout</h2>
        <form onSubmit={create} className="grid gap-4 sm:grid-cols-4">
          <div className="field"><label htmlFor="sn">Name</label><input id="sn" name="name" required /></div>
          <div className="field"><label htmlFor="se">Email</label><input id="se" name="email" type="email" required /></div>
          <div className="field"><label htmlFor="sp">Phone</label><input id="sp" name="phone" type="tel" /></div>
          <div className="field"><label htmlFor="sc">Cohort</label><input id="sc" name="cohort" placeholder="2026-cohort-1" /></div>
          <button className="btn btn-primary-paper sm:col-span-4 sm:justify-self-start">Create Scout</button>
        </form>
        {made ? <p role="status" className="font-[family-name:var(--font-mono)] text-[0.875rem]">{made.email} · temporary password <strong>{made.temporaryPassword}</strong> · code {made.referralCode} (shown once)</p> : null}
      </section>
      {msg ? <p role="status" className="text-[0.875rem] text-ink-muted">{msg}</p> : null}
      {!d ? <p className="text-ink-muted">Loading…</p> : (
        <>
          <ul className="border-t border-paper-line">
          {d.scouts.map((s) => (
            <li key={s.id} className="grid gap-3 border-b border-paper-line py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span><strong className="font-semibold">{s.user.name ?? s.user.email}</strong><span className="text-ink-muted"> · {s.cohort ?? "no cohort"} · {s.onboardedAt ? "onboarded" : "not onboarded yet"}</span></span>
                <span className="tnum t-meta text-ink-muted">{s.referralLink?.code} · {s.totalReferrals} clicks · {s.totalConverted} leads</span>
              </div>
              {s.rewards.length ? (
                <ul className="flex flex-wrap gap-2">{s.rewards.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 border border-paper-line bg-paper-0 px-3 py-1.5 text-[0.8125rem]">
                    <span>{r.data.title ?? r.data.type}</span><Badge s={r.status} />
                    {r.status === "PENDING" ? <button className="link-arrow !text-[0.625rem]" onClick={() => setReward(r.id, "APPROVED")}>Approve</button> : null}
                    {r.status === "APPROVED" ? <button className="link-arrow !text-[0.625rem]" onClick={() => setReward(r.id, "PAID")}>Mark paid</button> : null}
                    {r.status !== "CANCELLED" && r.status !== "PAID" ? <button className="link-arrow !text-[0.625rem] !text-[#a63a2c]" onClick={() => setReward(r.id, "CANCELLED")}>Cancel</button> : null}
                  </li>))}
                </ul>
              ) : null}
              {grant === s.id ? (
                <form onSubmit={(e) => giveReward(e, s.id)} className="grid gap-3 border border-paper-line bg-paper-0 p-4 sm:grid-cols-4">
                  <div className="field"><label>Type</label><select name="type" defaultValue="TRIP_CREDIT">{["TRIP_CREDIT", "EXPERIENCE", "MERCH", "STIPEND", "CASH"].map((t) => <option key={t}>{t}</option>)}</select></div>
                  <div className="field sm:col-span-2"><label>Title</label><input name="title" required placeholder="e.g. Scout Pass: Spiti" /></div>
                  <div className="field"><label>Amount (optional)</label><input name="amount" type="number" min={0} /></div>
                  <div className="field sm:col-span-3"><label>Notes</label><input name="notes" /></div>
                  <div className="flex items-end gap-3"><button className="btn btn-primary-paper !min-h-10">Grant</button><button type="button" className="link-arrow" onClick={() => setGrant(null)}>Cancel</button></div>
                </form>
              ) : <button className="link-arrow justify-self-start" onClick={() => setGrant(s.id)}>Grant a reward</button>}
            </li>
          ))}
          {!d.scouts.length ? <li className="py-10 text-center text-ink-muted">No Scouts yet.</li> : null}
        </ul>
        <Pager page={page} pages={d.pages} total={d.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}

/* ── Explorer leads (the founding-explorer campaign) ───────── */
interface Lead { id: string; fullName: string; email: string; normalizedPhone: string; dreamDestination: string | null; revealedDestination: string | null; referralCode: string | null; createdAt: string }
function Leads() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState<{ pages: number; total: number; submissions: Lead[] } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams({ page: String(page), limit: "25" });
    if (q) p.set("q", q);
    api<{ pages: number; total: number; submissions: Lead[] }>(`/api/admin/submissions?${p}`).then(setD).catch(() => null);
  }, [q, page]);
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="field w-64"><label htmlFor="lq">Search</label><input id="lq" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Name, email or phone" /></div>
        <a className="btn btn-ghost-paper" href="/api/admin/submissions/export">Export CSV</a>
      </div>
      {!d ? <p className="text-ink-muted">Loading…</p> : (
        <>
          <Table head={["Name", "Contact", "Dream destination", "Revealed", "Scout", "When"]} rows={d.submissions.map((s) => [s.fullName, `${s.email} ${s.normalizedPhone}`, s.dreamDestination ?? "", s.revealedDestination ?? "", s.referralCode ?? "", when(s.createdAt)])} empty="No submissions." />
          <Pager page={page} pages={d.pages} total={d.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}

/* ── Small shared pieces ───────────────────────────────────── */
function Pad({ children }: { children: ReactNode }) { return <div className="surface-paper section"><div className="wrap">{children}</div></div>; }
function Tile({ k, v, sub }: { k: string; v: string; sub: string }) {
  return <div className="grid gap-1.5 bg-paper-0 p-5 sm:p-6"><p className="t-meta text-ink-muted">{k}</p><p className="tnum t-stat">{v}</p><p className="text-[0.8125rem] text-ink-muted">{sub}</p></div>;
}
function Badge({ s }: { s: string }) {
  const tone = ["CONFIRMED", "COMPLETED", "APPROVED", "PAID"].includes(s) ? "text-ok-paper" : ["CANCELLED", "EXPIRED", "DECLINED"].includes(s) ? "text-[#a63a2c]" : "text-warn-paper";
  return <span className={`t-meta whitespace-nowrap ${tone}`}>{s.replace("_", " ")}</span>;
}
function Table({ head, rows, empty }: { head: string[]; rows: string[][]; empty: string }) {
  return (
    <div className="overflow-x-auto border border-paper-line bg-paper-0">
      <table className="w-full min-w-[560px] text-left text-[0.875rem]">
        <thead className="border-b border-paper-line"><tr className="t-meta text-ink-muted">{head.map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-paper-line last:border-b-0">{r.map((c, j) => <td key={j} className="px-4 py-3">{c}</td>)}</tr>)}{!rows.length ? <tr><td colSpan={head.length} className="px-4 py-8 text-center text-ink-muted">{empty}</td></tr> : null}</tbody>
      </table>
    </div>
  );
}
function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 text-[0.875rem] text-ink-muted">
      <span className="tnum">{total} total</span>
      <span className="flex items-center gap-4">
        <button className="link-arrow" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span className="tnum">{page} / {Math.max(1, pages)}</span>
        <button className="link-arrow" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </span>
    </div>
  );
}
