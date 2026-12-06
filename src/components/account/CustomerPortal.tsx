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
import { AuthForm } from "@/components/auth/AuthModal";

import { CustomerBookings } from "./CustomerBookings";
import { CustomerFavourites } from "./CustomerFavourites";
import { CustomerTravellers } from "./CustomerTravellers";
import { CustomerWallet } from "./CustomerWallet";
import { CustomerProfile } from "./CustomerProfile";
import { CustomerSupport } from "./CustomerSupport";
import { CustomerBooking, SavedTravellerItem, WalletData, CustomerTicket } from "./types";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { Icon } from "@/components/ui/Icon";

type AccountTab = "bookings" | "favourites" | "travellers" | "wallet" | "profile" | "support";

const VALID_TABS: AccountTab[] = ["bookings", "favourites", "travellers", "wallet", "profile", "support"];

export function CustomerPortal() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { me, refresh: refreshSession } = useSession();
  const { favourites } = useFavourites();

  const [activeTab, setActiveTab] = useState<AccountTab>("bookings");
  const [signingOut, setSigningOut] = useState(false);

  // Sync tab with URL search parameter (?tab=...)
  useEffect(() => {
    const tabParam = searchParams?.get("tab") as AccountTab;
    if (tabParam && VALID_TABS.includes(tabParam)) {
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

  // Signed out: render sign-in inline on the page instead of popping a bottom drawer
  if (me === null) {
    return (
      <div className="min-h-[calc(100svh-76px)] bg-paper-50 flex items-center justify-center px-3 sm:px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-8 shadow-xl">
          <AuthForm
            title="Welcome to Your Travel Hub"
            subtitle="Sign in with your email to view upcoming bookings, tax invoices, and co-travellers."
            onSuccess={() => {
              refreshSession();
            }}
          />
          <div className="mt-5 text-center">
            <Link
              href="/"
              className="text-xs font-semibold text-ink-muted hover:text-ink transition-colors"
            >
              ← Return to Collection
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const bookingsCount = bookingsData?.bookings?.length ?? 0;
  const favouritesCount = favourites.length;
  const travellersCount = travellersData?.travellers?.length ?? 0;
  const ticketsCount = ticketsData?.tickets?.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS").length ?? 0;
  const profileChecks = [
    Boolean(me.name?.trim()),
    Boolean(me.phone?.trim()),
    Boolean(me.originCity?.trim()),
    Boolean(me.travelStyle?.trim()),
    Boolean(me.gstin?.trim()),
  ];
  const profilePct = Math.round((profileChecks.filter(Boolean).length / profileChecks.length) * 100);
  const nextProfileHint = !me.phone
    ? "Add verified mobile number"
    : !me.gstin
    ? "Add GSTIN for B2B tax invoices"
    : !me.originCity
    ? "Set your home departure city"
    : "Profile ready for express checkout";

  const displayName = me.name?.trim() || me.email.split("@")[0];
  const userInitials = (me.name ? me.name.split(" ").map((n) => n[0]).join("") : me.email[0]).slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-paper-50 text-ink font-[family-name:var(--font-sans)]">
      {/* Top Banner / Account Header */}
      <div className="border-b border-paper-line bg-paper-0">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* User Profile Card Left */}
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-night-900 text-ivory flex items-center justify-center font-bold text-xl border border-night-line select-none">
                {userInitials}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                    {displayName}
                  </h1>
                  {walletData?.statusLabel && (
                    <span className="hidden sm:inline-flex items-center rounded-full bg-crimson/10 border border-crimson/25 px-2.5 py-0.5 text-[0.6875rem] font-bold text-crimson-deep uppercase">
                      {walletData.statusLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-muted mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{me.email}</span>
                  {me.phone && <span>· {me.phone}</span>}
                  <span>· {walletData?.tier || "Explorer Member"}</span>
                </p>
              </div>
            </div>

            {/* Quick Actions Right */}
            <div className="flex items-center gap-3">
              <Link
                href="/tours"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-paper-line bg-paper-50 px-4 py-2 text-xs font-semibold text-ink hover:bg-paper-100 transition-colors"
              >
                <span>Explore Journeys</span>
                <span>→</span>
              </Link>

              {me.role === "ADMIN" || me.role === "SUPER_ADMIN" ? (
                <Link
                  href="/admin"
                  className="rounded-full border border-crimson/30 bg-crimson/10 px-4 py-2 text-xs font-semibold text-crimson-deep hover:bg-crimson/15 transition-colors"
                >
                  Operations Admin →
                </Link>
              ) : null}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="rounded-full border border-paper-line bg-paper-0 px-4 py-2 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors disabled:opacity-50 cursor-pointer"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>

          {/* 3 Summary Stat Badges Strip */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-paper-line pt-5">
            <div className="flex items-center justify-between rounded-2xl border border-paper-line bg-paper-50/70 px-4 py-3">
              <div>
                <span className="text-[0.625rem] font-bold uppercase tracking-wider text-ink-muted block">
                  Journey Credits
                </span>
                <span className="font-price text-base font-bold text-ink">
                  {walletData ? `₹${walletData.creditBalance.toLocaleString("en-IN")}` : "₹5,000"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab("wallet")}
                className="text-xs font-semibold text-crimson hover:underline cursor-pointer"
              >
                Statement →
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-paper-line bg-paper-50/70 px-4 py-3">
              <div>
                <span className="text-[0.625rem] font-bold uppercase tracking-wider text-ink-muted block">
                  Expeditions Completed
                </span>
                <span className="font-mono text-base font-bold text-ink">
                  {walletData?.completedTrips ?? 0}
                </span>
              </div>
              <span className="text-[0.6875rem] text-ink-muted">
                Earn ₹5,000 / trip
              </span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-paper-line bg-paper-50/70 px-4 py-3">
              <div className="w-full mr-3">
                <div className="flex items-center justify-between text-[0.625rem] font-bold uppercase tracking-wider text-ink-muted mb-1">
                  <span>Profile Complete</span>
                  <span className="text-ink tnum">{profilePct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-paper-line overflow-hidden">
                  <div className="h-full bg-crimson rounded-full transition-[width] duration-500" style={{ width: `${profilePct}%` }} />
                </div>
                <span className="text-[0.625rem] text-ink-muted mt-1 block truncate">
                  {nextProfileHint}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Account Layout: Sidebar + Tab Content */}
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Mobile Horizontal Tab Scroller (Visible on < lg screens) */}
        <div className="lg:hidden sticky top-16 z-20 -mx-3 px-3 bg-paper-50 pt-1 pb-3 mb-2 overflow-x-auto no-scrollbar border-b border-paper-line">
          <nav aria-label="Account Tabs Mobile" className="flex items-center gap-2 min-w-max">
            {[
              { id: "bookings", label: "My Bookings", count: bookingsCount > 0 ? bookingsCount : null },
              { id: "favourites", label: "Saved Trips", count: favouritesCount > 0 ? favouritesCount : null },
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
                      ? "bg-night-900 text-ivory font-bold"
                      : "bg-paper-0 text-ink border border-paper-line hover:border-ink-muted"
                  }`}
                >
                  <span>{tabItem.label}</span>
                  {tabItem.count !== null && tabItem.count !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[0.625rem] font-bold ${
                        isActive ? "bg-ivory/20 text-ivory" : "bg-paper-100 text-ink-soft"
                      }`}
                    >
                      {tabItem.count}
                    </span>
                  )}
                  {tabItem.highlight && (
                    <span
                      className={`font-price text-[0.625rem] font-bold ${
                        isActive ? "text-champagne" : "text-ok-paper"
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
          <aside className="hidden lg:block rounded-3xl border border-paper-line bg-paper-0 p-3 space-y-1 sticky top-24">
            <nav aria-label="Account Tabs" className="space-y-1">
              {[
                {
                  id: "bookings",
                  label: "My Bookings",
                  count: bookingsCount > 0 ? bookingsCount : null,
                  icon: <Icon name="calendar" size={16} strokeWidth={1.9} />,
                },
                {
                  id: "favourites",
                  label: "Saved Trips",
                  count: favouritesCount > 0 ? favouritesCount : null,
                  icon: <Icon name="heart" size={16} strokeWidth={1.9} />,
                },
                {
                  id: "travellers",
                  label: "Saved Co-Travellers",
                  count: travellersCount > 0 ? travellersCount : null,
                  icon: <Icon name="users" size={16} strokeWidth={1.9} />,
                },
                {
                  id: "wallet",
                  label: "Wallet & Credits",
                  highlight: walletData ? `₹${walletData.creditBalance.toLocaleString("en-IN")}` : null,
                  icon: <Icon name="wallet" size={16} strokeWidth={1.9} />,
                },
                {
                  id: "profile",
                  label: "Profile & GSTIN",
                  icon: <Icon name="user" size={16} strokeWidth={1.9} />,
                },
                {
                  id: "support",
                  label: "Concierge & Support",
                  count: ticketsCount > 0 ? ticketsCount : null,
                  icon: <Icon name="chat" size={16} strokeWidth={1.9} />,
                },
              ].map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as AccountTab)}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-night-900 text-ivory font-bold"
                        : "text-ink-soft hover:text-ink hover:bg-paper-50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={isActive ? "text-ivory" : "text-ink-muted"}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </div>

                    {item.count !== null && item.count !== undefined && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[0.625rem] font-bold ${
                          isActive
                            ? "bg-ivory/20 text-ivory"
                            : "bg-paper-100 text-ink-soft"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}

                    {item.highlight && (
                      <span
                        className={`font-price text-[0.6875rem] font-bold ${
                          isActive ? "text-champagne" : "text-ok-paper"
                        }`}
                      >
                        {item.highlight}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-paper-line px-3">
              <Link
                href="/tours"
                className="text-[0.6875rem] text-ink-muted hover:text-ink transition-colors flex items-center gap-1.5"
              >
                <span>Browse fixed-date tours</span>
                <span>→</span>
              </Link>
            </div>
          </aside>

          {/* Active Tab Panel */}
          <div className="min-w-0">
            {activeTab === "bookings" && (
              <CustomerBookings
                bookings={bookingsData?.bookings || []}
                isLoading={loadingBookings}
                onRefresh={refetchBookings}
              />
            )}

            {activeTab === "favourites" && <CustomerFavourites />}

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
          </div>
        </div>
      </div>

      {/* ── ONE-X ON THE GROUND Credibility Showcase ── */}
      <section className="mt-14 border-t border-paper-line bg-paper-0 py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.2em] text-crimson">
              ONE-X ON THE GROUND
            </span>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-ink font-[family-name:var(--font-display)]">
              Hosted small-group departures, start to finish.
            </h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-ink-soft">
              Every ONE-X journey runs on fixed dates with small cohorts, vetted partner stays and transfers, and direct coordinator support before and during your departure.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:gap-6">
            <div className="rounded-3xl border border-paper-line bg-paper-50/70 p-5">
              <span className="text-2xl font-bold text-ink font-[family-name:var(--font-mono)]">6</span>
              <p className="mt-1 text-xs font-semibold text-ink">Curated Circuits</p>
              <p className="mt-0.5 text-[0.6875rem] text-ink-muted">Ladakh, Spiti, Himachal, Rajasthan, Uttarakhand, Meghalaya</p>
            </div>
            <div className="rounded-3xl border border-paper-line bg-paper-50/70 p-5">
              <span className="text-2xl font-bold text-ink font-[family-name:var(--font-mono)]">100%</span>
              <p className="mt-1 text-xs font-semibold text-ink">Hosted Departures</p>
              <p className="mt-0.5 text-[0.6875rem] text-ink-muted">Dedicated ONEX trip lead on every group batch</p>
            </div>
            <div className="rounded-3xl border border-paper-line bg-paper-50/70 p-5">
              <span className="text-2xl font-bold text-ink font-[family-name:var(--font-mono)]">Fixed</span>
              <p className="mt-1 text-xs font-semibold text-ink">Verified Schedules</p>
              <p className="mt-0.5 text-[0.6875rem] text-ink-muted">Live inventory across origin-specific packages</p>
            </div>
            <div className="rounded-3xl border border-paper-line bg-paper-50/70 p-5">
              <span className="text-2xl font-bold text-ink font-[family-name:var(--font-mono)]">10–20</span>
              <p className="mt-1 text-xs font-semibold text-ink">Group Cap</p>
              <p className="mt-0.5 text-[0.6875rem] text-ink-muted">Small-group pacing without overcrowded buses</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
