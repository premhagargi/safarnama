"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession, logout } from "@/lib/scout-session";
import { api } from "@/lib/client-api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";
import { Logo } from "@/components/brand/Logo";
import { AuthModal } from "@/components/auth/AuthModal";

import { CustomerBookings } from "./CustomerBookings";
import { CustomerTravellers } from "./CustomerTravellers";
import { CustomerWallet } from "./CustomerWallet";
import { CustomerProfile } from "./CustomerProfile";
import { CustomerSupport } from "./CustomerSupport";
import { CustomerBooking, SavedTravellerItem, WalletData, CustomerTicket } from "./types";

type AccountTab = "bookings" | "travellers" | "wallet" | "profile" | "support";

export function CustomerPortal() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { me, refresh: refreshSession } = useSession();

  const [activeTab, setActiveTab] = useState<AccountTab>("bookings");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Sync tab with URL search parameter (?tab=...)
  useEffect(() => {
    const tabParam = searchParams?.get("tab") as AccountTab;
    if (tabParam && ["bookings", "travellers", "wallet", "profile", "support"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const setTab = (t: AccountTab) => {
    setActiveTab(t);
    router.replace(`/account?tab=${t}`, { scroll: false });
  };

  // Queries for customer data
  const {
    data: bookingsData,
    isLoading: loadingBookings,
    refetch: refetchBookings,
  } = useQuery<{ bookings: CustomerBooking[]; total: number }>({
    queryKey: ["customer", "bookings"],
    queryFn: () => api<{ bookings: CustomerBooking[]; total: number }>("/api/user/bookings"),
    enabled: !!me,
  });

  const {
    data: travellersData,
    isLoading: loadingTravellers,
    refetch: refetchTravellers,
  } = useQuery<{ travellers: SavedTravellerItem[]; total: number }>({
    queryKey: ["customer", "travellers"],
    queryFn: () => api<{ travellers: SavedTravellerItem[]; total: number }>("/api/user/travellers"),
    enabled: !!me,
  });

  const {
    data: walletData,
    isLoading: loadingWallet,
  } = useQuery<WalletData>({
    queryKey: ["customer", "wallet"],
    queryFn: () => api<WalletData>("/api/user/wallet"),
    enabled: !!me,
  });

  const {
    data: ticketsData,
    isLoading: loadingTickets,
    refetch: refetchTickets,
  } = useQuery<{ tickets: CustomerTicket[]; total: number }>({
    queryKey: ["customer", "tickets"],
    queryFn: () => api<{ tickets: CustomerTicket[]; total: number }>("/api/user/tickets"),
    enabled: !!me,
  });

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      toast.success("Signed Out", { description: "You have been securely signed out." });
      refreshSession();
      queryClient.clear();
      router.push("/");
    } catch {
      toast.error("Sign Out Failed");
    } finally {
      setSigningOut(false);
    }
  };

  // Auto-open AuthModal when landing signed out so user saves a click
  useEffect(() => {
    if (me === null) {
      setAuthModalOpen(true);
    }
  }, [me]);

  // Still verifying session
  if (me === undefined) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-paper-50 gap-3">
        <Spinner size={26} className="text-ink" />
        <p className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-wider text-ink-muted">
          Loading your travel account…
        </p>
      </div>
    );
  }

  if (me === null) {
    return (
      <div className="min-h-[calc(100svh-76px)] bg-paper-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-paper-line bg-paper-0 p-8 sm:p-10 shadow-xl text-center space-y-6">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-crimson/10 border border-crimson/20 text-crimson mx-auto">
            <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink font-[family-name:var(--font-sans)]">
              Welcome to Your Travel Hub
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted mt-2 leading-relaxed">
              Sign in with your email to view upcoming bookings, download tax invoices, and manage saved co-travellers.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full rounded-xl bg-crimson py-3 text-xs font-semibold text-ivory hover:bg-crimson-deep transition-colors shadow-sm cursor-pointer"
            >
              Sign In to My Account
            </button>
            <Link
              href="/"
              className="block text-xs font-semibold text-ink-muted hover:text-ink transition-colors pt-2"
            >
              ← Return to Collection
            </Link>
          </div>
        </div>

        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => {
            refreshSession();
            setAuthModalOpen(false);
          }}
        />
      </div>
    );
  }

  const firstName = (me.name || me.email.split("@")[0]).split(" ")[0];
  const userInitials = (me.name ? me.name.split(" ").map((n) => n[0]).join("") : me.email[0]).slice(0, 2).toUpperCase();
  const bookingsCount = bookingsData?.bookings?.length ?? 0;
  const travellersCount = travellersData?.travellers?.length ?? 0;
  const ticketsCount = ticketsData?.tickets?.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS").length ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-[family-name:var(--font-sans)]">
      {/* Top Banner / Account Header (ORN Inspiration) */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* User Profile Card Left */}
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-slate-900 to-slate-700 text-white flex items-center justify-center font-bold text-xl shadow-xs border border-slate-200 select-none">
                {userInitials}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                    {me.name || "Prem Hagaragi"}
                  </h1>
                  {walletData?.statusLabel && (
                    <span className="hidden sm:inline-flex items-center rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-[0.6875rem] font-bold text-amber-900 uppercase">
                      {walletData.statusLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{me.email}</span>
                  {me.phone && <span>· {me.phone}</span>}
                  <span>· Member since Oct 2026</span>
                </p>
              </div>
            </div>

            {/* Quick Actions Right */}
            <div className="flex items-center gap-3">
              <Link
                href="/tours"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors shadow-2xs"
              >
                <span>Explore Journeys</span>
                <span>→</span>
              </Link>

              {me.role === "ADMIN" || me.role === "SUPER_ADMIN" ? (
                <Link
                  href="/admin"
                  className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100/70 transition-colors"
                >
                  Operations Admin →
                </Link>
              ) : null}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>

          {/* ORN-Style 3 Stat Badges Strip */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
              <div>
                <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 block">
                  Journey Credits
                </span>
                <span className="font-mono text-base font-bold text-slate-900">
                  {walletData ? `₹${walletData.creditBalance.toLocaleString("en-IN")}` : "₹5,000"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab("wallet")}
                className="text-xs font-semibold text-brass hover:underline"
              >
                Statement →
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
              <div>
                <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 block">
                  Expeditions Completed
                </span>
                <span className="font-mono text-base font-bold text-slate-900">
                  {walletData?.completedTrips ?? 0}
                </span>
              </div>
              <span className="text-[0.6875rem] text-slate-400">
                Earn ₹5,000 / trip
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
              <div className="w-full mr-3">
                <div className="flex items-center justify-between text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  <span>Profile Complete</span>
                  <span className="text-slate-700">80%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-slate-900 rounded-full" style={{ width: "80%" }} />
                </div>
                <span className="text-[0.625rem] text-slate-500 mt-1 block truncate">
                  Add GSTIN for tax invoice credit
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Account Layout: Sidebar + Tab Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Mobile Horizontal Tab Scroller (Visible on < lg screens) */}
        <div className="lg:hidden sticky top-16 z-20 -mx-4 px-4 bg-slate-50/95 backdrop-blur-md pt-1 pb-3 mb-2 overflow-x-auto no-scrollbar border-b border-slate-200/80">
          <nav aria-label="Account Tabs Mobile" className="flex items-center gap-2 min-w-max">
            {[
              { id: "bookings", label: "My Bookings", count: bookingsCount > 0 ? bookingsCount : null },
              { id: "travellers", label: "Co-Travellers", count: travellersCount > 0 ? travellersCount : null },
              { id: "wallet", label: "Wallet & Credits", highlight: walletData ? `₹${walletData.creditBalance.toLocaleString("en-IN")}` : null },
              { id: "profile", label: "Profile & GSTIN" },
              { id: "support", label: "Concierge", count: ticketsCount > 0 ? ticketsCount : null },
            ].map((tabItem) => {
              const isActive = activeTab === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setTab(tabItem.id as AccountTab)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? "bg-slate-900 text-white shadow-2xs font-bold"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300 shadow-3xs"
                  }`}
                >
                  <span>{tabItem.label}</span>
                  {tabItem.count !== null && tabItem.count !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[0.625rem] font-bold ${
                        isActive ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tabItem.count}
                    </span>
                  )}
                  {tabItem.highlight && (
                    <span
                      className={`font-mono text-[0.625rem] font-bold ${
                        isActive ? "text-emerald-300" : "text-emerald-700"
                      }`}
                    >
                      {tabItem.highlight}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 items-start">
          {/* Desktop Sidebar Navigation */}
          <aside className="hidden lg:block rounded-2xl border border-slate-200 bg-white p-3 shadow-xs space-y-1 sticky top-24">
            <nav aria-label="Account Tabs" className="space-y-1">
              {[
                {
                  id: "bookings",
                  label: "My Bookings",
                  count: bookingsCount > 0 ? bookingsCount : null,
                  icon: (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  ),
                },
                {
                  id: "travellers",
                  label: "Saved Co-Travellers",
                  count: travellersCount > 0 ? travellersCount : null,
                  icon: (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  ),
                },
                {
                  id: "wallet",
                  label: "Wallet & Credits",
                  highlight: walletData ? `₹${walletData.creditBalance.toLocaleString("en-IN")}` : null,
                  icon: (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <rect x="2" y="5" width="20" height="14" rx="2" />
                      <line x1="2" y1="10" x2="22" y2="10" />
                    </svg>
                  ),
                },
                {
                  id: "profile",
                  label: "Profile & GSTIN",
                  icon: (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  ),
                },
                {
                  id: "support",
                  label: "Concierge & Support",
                  count: ticketsCount > 0 ? ticketsCount : null,
                  icon: (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  ),
                },
              ].map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as AccountTab)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-slate-900 text-white shadow-2xs font-bold"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/70"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={isActive ? "text-white" : "text-slate-400"}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </div>

                    {item.count !== null && item.count !== undefined && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[0.625rem] font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}

                    {item.highlight && (
                      <span
                        className={`font-mono text-[0.6875rem] font-bold ${
                          isActive ? "text-emerald-300" : "text-emerald-700"
                        }`}
                      >
                        {item.highlight}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-slate-100 px-3">
              <Link
                href="/tours"
                className="text-[0.6875rem] text-slate-400 hover:text-slate-700 transition-colors flex items-center gap-1.5"
              >
                <span>Browse fixed-date tours</span>
                <span>→</span>
              </Link>
            </div>
          </aside>

          {/* Active Tab Panel */}
          <main className="min-w-0">
            {activeTab === "bookings" && (
              <CustomerBookings
                bookings={bookingsData?.bookings || []}
                isLoading={loadingBookings}
                onRefresh={refetchBookings}
              />
            )}

            {activeTab === "travellers" && (
              <CustomerTravellers
                travellers={travellersData?.travellers || []}
                isLoading={loadingTravellers}
                onRefresh={refetchTravellers}
              />
            )}

            {activeTab === "wallet" && (
              <CustomerWallet
                wallet={walletData || null}
                isLoading={loadingWallet}
              />
            )}

            {activeTab === "profile" && (
              <CustomerProfile
                user={me}
                onRefresh={refreshSession}
              />
            )}

            {activeTab === "support" && (
              <CustomerSupport
                tickets={ticketsData?.tickets || []}
                isLoading={loadingTickets}
                onRefresh={refetchTickets}
              />
            )}
          </main>
        </div>
      </div>

      {/* ── ONE-X ON THE GROUND Credibility Showcase (ORN Europe inspiration) ── */}
      <section className="mt-14 border-t border-slate-200 bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.2em] text-[#C7A86B]">
              ONE-X ON THE GROUND
            </span>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 font-[family-name:var(--font-display)]">
              We’re on the ground where you explore.
            </h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
              ONE-X runs dedicated route operations and resident curator hubs across South India and the Western Ghats — not an anonymous booking desk forwarding your journey to a stranger. Real ONE-X Hosts, vetted private 4x4s and luxury tempo travellers, and 24/7 on-trip dispatch in the same time zone as your expedition.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:gap-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <span className="text-2xl font-bold text-slate-900 font-[family-name:var(--font-mono)]">5</span>
              <p className="mt-1 text-xs font-semibold text-slate-800">Live Expedition Hubs</p>
              <p className="mt-0.5 text-[0.6875rem] text-slate-500">Hampi, Gokarna, Wayanad, Coorg, Nilgiris</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <span className="text-2xl font-bold text-slate-900 font-[family-name:var(--font-mono)]">100%</span>
              <p className="mt-1 text-xs font-semibold text-slate-800">Resident Hosts</p>
              <p className="mt-0.5 text-[0.6875rem] text-slate-500">Dedicated curators on every hosted group departure</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <span className="text-2xl font-bold text-slate-900 font-[family-name:var(--font-mono)]">24/7</span>
              <p className="mt-1 text-xs font-semibold text-slate-800">On-Trip Route Line</p>
              <p className="mt-0.5 text-[0.6875rem] text-slate-500">Instant WhatsApp route and logistics assistance</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <span className="text-2xl font-bold text-slate-900 font-[family-name:var(--font-mono)]">8–12</span>
              <p className="mt-1 text-xs font-semibold text-slate-800">Cohort Group Cap</p>
              <p className="mt-0.5 text-[0.6875rem] text-slate-500">Intimate small groups, never overcrowded</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
