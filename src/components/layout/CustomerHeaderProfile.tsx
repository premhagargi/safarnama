"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, logout } from "@/lib/scout-session";
import { AuthModal } from "@/components/auth/AuthModal";
import { toast } from "sonner";

interface CustomerHeaderProfileProps {
  tone?: "paper" | "night";
}

export function openAuthDrawer() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("oxd-open-auth"));
  }
}

export function SignInTrigger({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { me } = useSession();
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (me) router.push("/account");
        else openAuthDrawer();
      }}
      className={className}
    >
      {children}
    </button>
  );
}

export function CustomerHeaderProfile({ tone = "paper" }: CustomerHeaderProfileProps) {
  const router = useRouter();
  const { me, loading, refresh } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const night = tone === "night";

  // Listen for custom "oxd-open-auth" events so inline "Sign in" buttons open the drawer in place
  useEffect(() => {
    const onOpen = () => setAuthModalOpen(true);
    window.addEventListener("oxd-open-auth", onOpen);
    return () => window.removeEventListener("oxd-open-auth", onOpen);
  }, []);

  // Close dropdown on outside click or escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
      toast.success("Signed Out", { description: "Session ended securely." });
      setDropdownOpen(false);
      refresh();
      router.push("/");
    } catch {
      toast.error("Sign Out Failed");
    } finally {
      setIsSigningOut(false);
    }
  };

  // During initial hydration, if resolving and no cached user, show matching neutral placeholder to eliminate layout shift / flash
  if (loading && me === undefined) {
    return (
      <div
        className={`h-7 w-16 rounded-full border opacity-40 animate-pulse ${
          night ? "border-ivory/15 bg-night-800/40" : "border-slate-200 bg-slate-100/60"
        }`}
        aria-hidden="true"
      />
    );
  }

  // If not signed in: both mobile and desktop open AuthModal directly in 1 click
  if (!me) {
    return (
      <>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className={`inline-flex lg:hidden h-9 items-center rounded-full px-3.5 t-label transition-colors cursor-pointer ${
            night
              ? "text-ivory hover:text-champagne"
              : "text-ink hover:text-crimson"
          }`}
          aria-label="Login to your account"
        >
          Login
        </button>

        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className={`hidden lg:inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 t-label transition-all cursor-pointer ${
            night
              ? "border-ivory/25 bg-night-800/80 text-ivory hover:border-champagne hover:text-champagne hover:bg-night-800"
              : "border-paper-line bg-paper-0 text-ink hover:border-ink"
          }`}
          aria-label="Sign In or Access Account"
        >
          <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>Sign In</span>
        </button>

        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => {
            refresh();
            setAuthModalOpen(false);
            toast.success("Welcome Back", { description: "Your account is active." });
          }}
        />
      </>
    );
  }

  // When signed in: Circular Avatar with Initial + Dropdown (compact quiet luxury)
  const displayName = me.name || me.email.split("@")[0];
  const initial = (me.name ? me.name[0] : me.email[0]).toUpperCase();
  const isAdmin = me.role === "ADMIN" || me.role === "SUPER_ADMIN";

  return (
    <div ref={containerRef} className="relative inline-flex items-center text-left">
      <button
        type="button"
        onClick={() => setDropdownOpen((prev) => !prev)}
        className={`relative flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-200 cursor-pointer border hover:scale-105 active:scale-95 shadow-xs ${
          night
            ? "border-champagne/40 bg-night-800 text-ivory hover:border-champagne ring-1 ring-champagne/20"
            : "border-paper-line bg-paper-0 text-ink hover:border-brass/80 ring-1 ring-black/5"
        }`}
        aria-expanded={dropdownOpen}
        aria-haspopup="true"
        aria-label={`Account menu for ${displayName}`}
        title={displayName}
      >
        <span className="h-full w-full rounded-full bg-gradient-to-tr from-slate-900 to-slate-700 text-ivory flex items-center justify-center font-bold text-[0.8125rem] select-none shadow-xs">
          {initial}
        </span>
      </button>

      {/* Floating Dropdown Menu */}
      {dropdownOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-64 origin-top-right rounded-3xl border border-slate-200 bg-white p-2 shadow-2xl ring-1 ring-black/5 focus:outline-none z-50 text-slate-900 animate-fadeIn"
        >
          {/* User Info Header */}
          <div className="p-3 border-b border-slate-100 bg-slate-50/70 rounded-2xl mb-1">
            <p className="text-xs font-bold text-slate-900 truncate font-[family-name:var(--font-sans)]">
              {displayName}
            </p>
            <p className="text-[0.6875rem] text-slate-500 truncate mt-0.5">
              {me.email}
            </p>
            <span className="inline-block mt-2 rounded-full bg-indigo-50 border border-indigo-200/80 px-2 py-0.2 text-[0.625rem] font-bold text-indigo-700 uppercase">
              {me.role === "MEMBER" ? "Founding Explorer" : me.role}
            </span>
          </div>

          {/* Navigation Links */}
          <div className="space-y-0.5 py-1">
            <Link
              href="/account?tab=bookings"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            >
              <svg className="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>My Bookings</span>
            </Link>

            <Link
              href="/account?tab=travellers"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            >
              <svg className="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span>Saved Co-Travellers</span>
            </Link>

            <Link
              href="/account?tab=wallet"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            >
              <svg className="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <line x1="2" y1="10" x2="22" y2="10" />
              </svg>
              <span>Wallet & Vouchers</span>
            </Link>

            <Link
              href="/account?tab=profile"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            >
              <svg className="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Profile & GSTIN</span>
            </Link>

            <Link
              href="/account?tab=support"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            >
              <svg className="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>Concierge & Support</span>
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50/60 hover:bg-indigo-100/70 transition-colors mt-1"
              >
                <svg className="h-4 w-4 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                </svg>
                <span>Operations Admin →</span>
              </Link>
            )}
          </div>

          {/* Sign Out Action */}
          <div className="pt-1 mt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="w-full flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>{isSigningOut ? "Signing out…" : "Sign out"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
