"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo, BrandIcon } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { MEMBERS_NAV, PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { CustomerHeaderProfile } from "@/components/layout/CustomerHeaderProfile";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href);
}

/** Pages that open on a full-bleed dark photograph/banner: the header floats transparent over it. */
// "/index" is how the home page can be named when the server re-renders it in the background.
const OVERLAY = /^\/(?:index\/?)?$|^\/destinations\/[^/]+\/?$|^\/events\/?$/;
/** Listing, search, and detail pages hide the mobile topbar (logo/hamburger/login). */
const HIDE_MOBILE_HEADER = /^\/(?:tours|vacations)(?:\/[^/]+)?\/?$|^\/search\/?$/;

const linkBase =
  "relative inline-flex min-h-11 items-center px-1.5 xl:px-3 text-[0.75rem] xl:text-[0.8rem] font-semibold tracking-[0.08em] xl:tracking-[0.12em] uppercase transition-colors whitespace-nowrap";

export function openMobileMenu() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("oxd-open-mobile-menu"));
  }
}

export function MobileMenuTrigger({ variant = "circle" }: { variant?: "circle" | "pill" }) {
  return (
    <button
      type="button"
      onClick={openMobileMenu}
      aria-label="Open navigation menu"
      className={
        variant === "circle"
          ? "grid h-10 w-10 place-items-center rounded-full bg-paper-0/95 text-ink shadow-md backdrop-blur-xs transition-transform active:scale-95 cursor-pointer lg:hidden"
          : "inline-flex h-9 items-center gap-1.5 rounded-full border border-paper-line bg-paper-0 px-3 text-xs font-semibold text-ink shadow-2xs transition-colors hover:border-ink/40 cursor-pointer lg:hidden"
      }
    >
      <Icon name="menu" size={variant === "circle" ? 18 : 16} />
      {variant === "pill" ? <span>Menu</span> : null}
    </button>
  );
}

export function SiteHeader() {
  const pathname = usePathname() || "/";
  // On a fresh load of the home page the router's pathname could read differently from the
  // address bar, which drew the solid bar over the photo until the first scroll. The address bar,
  // read for the current route, decides; during a route change the router's value stands in.
  const [live, setLive] = useState(() =>
    typeof window === "undefined" ? null : { for: pathname, path: window.location.pathname }
  );
  // eslint-disable-next-line react-hooks/set-state-in-effect -- re-reads the address bar after each route change
  useEffect(() => setLive({ for: pathname, path: window.location.pathname }), [pathname]);
  const overlay = OVERLAY.test(live && live.for === pathname ? live.path : pathname);
  const hideMobileHeader = HIDE_MOBILE_HEADER.test(pathname);

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mounted, setMounted] = useState(false);

  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => setMenuOpen(false), [pathname]);

  // Allow floating mobile menu buttons (e.g. on trip detail/listing pages) to open the nav drawer
  useEffect(() => {
    const onOpen = () => setMenuOpen(true);
    window.addEventListener("oxd-open-mobile-menu", onOpen);
    return () => window.removeEventListener("oxd-open-mobile-menu", onOpen);
  }, []);

  // Solid after 40px; hide on scroll down, reveal on intentional scroll up.
  useEffect(() => {
    let last = window.scrollY;
    let upAccum = 0;
    let ticking = false;
    hiddenRef.current = false;
    setHidden(false);

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - last;
        setScrolled(y > 40);

        let nextHidden = hiddenRef.current;
        if (y < 140) {
          nextHidden = false;
          upAccum = 0;
        } else if (delta > 3) {
          // Any sustained downward motion hides and keeps hidden
          nextHidden = true;
          upAccum = 0;
        } else if (delta < -2) {
          // Only reveal after deliberate upward scroll (>18px), never on micro-jitter
          upAccum += -delta;
          if (upAccum > 18) {
            nextHidden = false;
          }
        }

        if (nextHidden !== hiddenRef.current) {
          hiddenRef.current = nextHidden;
          setHidden(nextHidden);
          window.dispatchEvent(
            new CustomEvent("oxd-header-visibility", { detail: { hidden: nextHidden } })
          );
        }
        last = y;
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const closeMenu = useCallback((returnFocus = true) => {
    setMenuOpen(false);
    if (returnFocus) requestAnimationFrame(() => toggle.current?.focus());
  }, []);

  // Mobile menu: lock scroll, focus, trap Tab, Esc to close.
  useEffect(() => {
    document.documentElement.classList.toggle("lock-scroll", menuOpen);
    if (!menuOpen) {
      return;
    }
    const raf = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
      if (e.key === "Tab" && panel.current) {
        const f = Array.from(panel.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),select"));
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setMenuOpen(false);
    // Safari before 14 only has the older addListener; without this the whole site errors there.
    if (mq.addEventListener) mq.addEventListener("change", onMq);
    else mq.addListener(onMq);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      if (mq.removeEventListener) mq.removeEventListener("change", onMq);
      else mq.removeListener(onMq);
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("lock-scroll");
    };
  }, [menuOpen, closeMenu]);

  const isTransparent = overlay && !scrolled;
  const night = isTransparent;

  const linkTone = (active: boolean) =>
    night ? (active ? "text-ivory" : "text-ivory/70 hover:text-ivory") : active ? "text-ink" : "text-ink-muted hover:text-ink";
  const underline = (active: boolean) =>
    `absolute inset-x-2 xl:inset-x-3 bottom-2 h-px origin-left transition-transform duration-slow ${
      night ? "bg-champagne" : "bg-ink"
    } ${active ? "scale-x-100" : "scale-x-0"}`;

  const navLink = (item: { label: string; href: string }) => {
    const active = isActive(pathname, item.href);
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`${linkBase} ${linkTone(active)}`}>
        {item.label}
        <span aria-hidden className={underline(active)} />
      </Link>
    );
  };

  return (
    <>
      <header
        data-hidden={hidden && !menuOpen}
        // React keeps the server's classes on first paint even when they differ; changing the string
        // once mounted makes it write the correct ones, whatever the cached page said.
        className={`site-header ${mounted ? "is-live " : ""}z-50 transition-[transform,background-color,border-color,color] duration-slow ease-emphasis ${
          hideMobileHeader ? "hidden lg:block " : ""
        }${
          overlay ? "fixed inset-x-0 top-0" : "sticky top-0"
        } ${hidden && !menuOpen ? "-translate-y-full" : "translate-y-0"} ${
          isTransparent
            ? "border-b border-transparent bg-transparent text-ivory"
            : night
            ? "border-b border-night-line bg-night-900 text-ivory"
            : "border-b border-paper-line bg-paper-0 text-ink"
        }`}
      >
        {/* Legibility scrim over photography — taller than the bar, so it has no visible edge. */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-36 bg-gradient-to-b from-night-900/60 via-night-900/20 to-transparent transition-opacity duration-slow ${
            isTransparent ? "opacity-100" : "opacity-0"
          }`}
        />
        <div className="mx-auto grid h-16 w-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 sm:px-6 lg:h-[76px] lg:gap-3 lg:px-8 xl:gap-6 xl:px-12">
          {/* Left: first three links (desktop) / menu button + logo (mobile) */}
          <nav aria-label="Primary" className="hidden items-center lg:flex">
            {PRIMARY_NAV.slice(0, 3).map(navLink)}
          </nav>
          <div className="flex items-center gap-2 lg:hidden">
            <button
              ref={toggle}
              type="button"
              className={`-ml-2 inline-flex h-11 items-center gap-2 px-2 ${night ? "text-ivory" : "text-ink"}`}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label="Open menu"
              onClick={() => setMenuOpen(true)}
            >
              <Icon name="menu" size={22} />
            </button>
            <Logo tone={night ? "night" : "paper"} size="sm" priority />
          </div>

          {/* Centre: wordmark (desktop) with guaranteed breathing room */}
          <div className="hidden justify-center px-4 xl:px-8 shrink-0 lg:flex">
            <Logo tone={night ? "night" : "paper"} priority />
          </div>
          <div className="lg:hidden" />

          {/* Right */}
          <div className="flex items-center justify-end gap-1.5 lg:gap-2.5 xl:gap-3">
            <nav aria-label="More" className="hidden items-center lg:flex">
              {PRIMARY_NAV.slice(3).map(navLink)}
            </nav>

            <div className="hidden shrink-0 lg:block">
              <OriginPicker compact tone={night ? "night" : "paper"} />
            </div>

            {/* Customer Account / Profile Dropdown & Login Trigger */}
            <CustomerHeaderProfile tone={night ? "night" : "paper"} />
          </div>
        </div>
      </header>

      {/* ── Mobile menu: portalled to <body> so no ancestor's backdrop-filter
             or transform can clip it. Sized to fit one screen — no scroll. ── */}
      {mounted &&
        menuOpen &&
        createPortal(
          <div
            id="mobile-menu"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="mobile-menu surface-paper fixed inset-0 z-[200] flex flex-col bg-paper-50 text-ink lg:hidden"
          >
            <div className="flex h-16 flex-none items-center justify-between gap-2 border-b border-paper-line px-3 sm:px-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-autofocus
                  onClick={() => closeMenu()}
                  aria-label="Close menu"
                  className="-ml-2 inline-flex h-11 items-center gap-2 px-2 text-ink"
                >
                  <Icon name="close" size={22} />
                </button>
                <Logo tone="paper" size="sm" />
              </div>
              <OriginPicker compact tone="paper" />
            </div>

            <div className="flex min-h-0 flex-1 flex-col justify-between px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1 sm:px-6">
              <ol className="grid">
                {[...PRIMARY_NAV, MEMBERS_NAV].map((item, i) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href} className="mm-in border-b border-paper-line" style={{ ["--i" as string]: i }}>
                      <Link
                        href={item.href}
                        onClick={() => closeMenu(false)}
                        aria-current={active ? "page" : undefined}
                        className="flex items-center gap-4 py-[1.1rem]"
                      >
                        <span
                          className={`font-[family-name:var(--font-display)] text-[1.9rem] font-extralight leading-none ${
                            active ? "text-crimson" : "text-ink"
                          }`}
                        >
                          {item.label}
                        </span>
                        <Icon name="arrow" size={16} className="ml-auto text-crimson/80" />
                      </Link>
                    </li>
                  );
                })}
              </ol>

              <div className="mm-in grid gap-3 pt-5" style={{ ["--i" as string]: 6 }}>
                <ul className="flex flex-wrap gap-x-5 gap-y-1 pb-1">
                  {SECONDARY_NAV.slice(0, 4).map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => closeMenu(false)}
                        className="inline-flex min-h-9 items-center text-[0.875rem] text-ink-muted hover:text-ink"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
