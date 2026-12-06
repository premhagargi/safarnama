"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, logout } from "@/lib/scout-session";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { Icon } from "@/components/ui/Icon";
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
  const { me, refresh } = useSession();
  const { favourites } = useFavourites();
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

  // If not signed in (including initial check before /api/auth/me settles):
  // keep Login / Sign In immediately clickable in 1 click without a dead skeleton placeholder.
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
          className={`hidden lg:inline-flex h-9 items-center gap-2 rounded-full border px-3.5 t-label leading-none whitespace-nowrap transition-all cursor-pointer ${
            night
              ? "border-ivory/30 bg-night-800/80 text-ivory hover:border-champagne hover:text-champagne hover:bg-night-800"
              : "border-paper-line bg-paper-0 text-ink hover:border-ink"
          }`}
          aria-label="Sign In or Access Account"
        >
          <Icon name="user" size={14} strokeWidth={2} className="shrink-0" />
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
        <span className="h-full w-full rounded-full bg-night-900 text-ivory flex items-center justify-center font-bold text-[0.8125rem] select-none shadow-xs">
          {initial}
        </span>
      </button>

      {/* Floating Dropdown Menu */}
      {dropdownOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-64 origin-top-right rounded-3xl border border-paper-line bg-paper-0 p-2 shadow-2xl ring-1 ring-night-900/5 focus:outline-none z-50 text-ink animate-fadeIn"
        >
          {/* User Info Header */}
          <div className="p-3 border-b border-paper-line bg-paper-50 rounded-2xl mb-1">
            <p className="text-xs font-bold text-ink truncate font-[family-name:var(--font-sans)]">
              {displayName}
            </p>
            <p className="text-[0.6875rem] text-ink-muted truncate mt-0.5">
              {me.email}
            </p>
            <span className="inline-block mt-2 rounded-full bg-crimson/10 border border-crimson/20 px-2.5 py-0.5 text-[0.625rem] font-bold text-crimson uppercase">
              {me.role === "MEMBER" ? "Founding Explorer" : me.role}
            </span>
          </div>

          {/* Navigation Links */}
          <div className="space-y-0.5 py-1">
            <Link
              href="/account/?tab=bookings"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors"
            >
              <Icon name="calendar" size={16} strokeWidth={1.9} className="text-ink-muted" />
              <span>My Bookings</span>
            </Link>

            <Link
              href="/account/?tab=favourites"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center justify-between gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Icon name="heart" size={16} strokeWidth={1.9} className="text-crimson" />
                <span>Saved Trips</span>
              </span>
              {favourites.length > 0 ? (
                <span className="rounded-full bg-crimson/10 px-2 py-0.5 text-[0.625rem] font-bold text-crimson tnum">
                  {favourites.length}
                </span>
              ) : null}
            </Link>

            <Link
              href="/account/?tab=travellers"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors"
            >
              <Icon name="users" size={16} strokeWidth={1.9} className="text-ink-muted" />
              <span>Saved Co-Travellers</span>
            </Link>

            <Link
              href="/account/?tab=wallet"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors"
            >
              <Icon name="wallet" size={16} strokeWidth={1.9} className="text-ink-muted" />
              <span>Wallet &amp; Vouchers</span>
            </Link>

            <Link
              href="/account/?tab=profile"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors"
            >
              <Icon name="user" size={16} strokeWidth={1.9} className="text-ink-muted" />
              <span>Profile &amp; GSTIN</span>
            </Link>

            <Link
              href="/account/?tab=support"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-ink-soft hover:bg-paper-100 hover:text-ink transition-colors"
            >
              <Icon name="chat" size={16} strokeWidth={1.9} className="text-ink-muted" />
              <span>Concierge &amp; Support</span>
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-crimson bg-crimson/5 hover:bg-crimson/10 transition-colors mt-1"
              >
                <Icon name="dashboard" size={16} strokeWidth={1.9} className="text-crimson" />
                <span>Operations Admin →</span>
              </Link>
            )}
          </div>

          {/* Sign Out Action */}
          <div className="pt-1 mt-1 border-t border-paper-line">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="w-full flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-crimson hover:bg-crimson/5 transition-colors cursor-pointer text-left"
            >
              <Icon name="logout" size={16} strokeWidth={1.9} />
              <span>{isSigningOut ? "Signing out…" : "Sign out"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
