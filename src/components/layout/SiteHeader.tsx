"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { SITE } from "@/lib/site";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href);
}

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menuTop, setMenuTop] = useState(64);
  const bar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const isDetailPage = /^\/(tours|vacations)\/[^/]+/.test(pathname);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("lock-scroll", open);
    if (!open) return;
    // The preview strip can push the header down: open the panel right under it.
    setMenuTop(Math.round(bar.current?.getBoundingClientRect().bottom ?? 64));
    panel.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>("a,button");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          toggle.current?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      ref={bar}
      className={`z-50 border-b transition-[border-color,background-color] duration-300 ${
        isDetailPage ? "fixed top-0 inset-x-0" : "sticky top-0 surface-night"
      } ${
        open
          ? "border-night-line bg-night-900"
          : scrolled
            ? "border-night-line bg-night-900/95 backdrop-blur-md"
            : isDetailPage
              ? "border-transparent bg-transparent"
              : "border-transparent bg-night-900"
      }`}
    >
      <div className={`wrap flex h-16 items-center ${isDetailPage ? "justify-end" : "justify-between"} gap-4 lg:h-[76px]`}>
        {!isDetailPage ? <Logo /> : null}

        {!isDetailPage ? (
          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {PRIMARY_NAV.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`group relative inline-flex min-h-11 items-center px-3.5 text-[0.875rem] font-medium tracking-[0.02em] transition-colors ${
                        active ? "text-ivory" : "text-ivory-muted hover:text-ivory"
                      }`}
                    >
                      {item.label}
                      <span
                        aria-hidden
                        className={`absolute inset-x-3.5 bottom-2 h-px origin-left bg-champagne transition-transform duration-300 ${
                          active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                        }`}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}

        <div className="flex items-center gap-2">
          {!isDetailPage ? (
            <>
              <div className="hidden md:block">
                <OriginPicker compact />
              </div>
              <Link href="/#first-word" className="btn btn-ghost-night hidden !min-h-10 !px-4 lg:inline-flex">
                Get first word
              </Link>
            </>
          ) : null}
          <button
            ref={toggle}
            type="button"
            className={`inline-flex h-11 w-11 items-center justify-center text-ivory ${isDetailPage ? "" : "lg:hidden"}`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? "close" : "menu"} size={24} />
          </button>
        </div>
      </div>

      {/* Mobile / overlay menu */}
      <div
        id="mobile-menu"
        ref={panel}
        hidden={!open}
        style={{ top: menuTop }}
        className={`surface-night fixed inset-x-0 bottom-0 z-40 overflow-y-auto border-t border-night-line ${
          isDetailPage ? "" : "lg:hidden"
        }`}
      >
        <div className="wrap flex min-h-full flex-col pb-10 pt-6">
          <div className="mb-6 md:hidden">
            <OriginPicker />
          </div>
          <nav aria-label="Menu">
            <ol className="grid">
              {PRIMARY_NAV.map((item, i) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href} className="border-b border-night-line">
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className="group flex items-baseline gap-4 py-4"
                    >
                      <span className="t-meta w-6 text-champagne">{String(i + 1).padStart(2, "0")}</span>
                      <span className={`font-[family-name:var(--font-display)] text-[2.25rem] font-medium leading-none ${active ? "text-champagne" : "text-ivory"}`}>
                        {item.label}
                      </span>
                      <span className="ml-auto hidden text-[0.8125rem] text-ivory-muted min-[420px]:inline">{item.note}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </nav>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-1">
            {SECONDARY_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center text-[0.9375rem] text-ivory-muted hover:text-ivory">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-10">
            <Link href="/#first-word" onClick={() => setOpen(false)} className="btn btn-primary-night w-full">
              Get first word
            </Link>
            <p className="t-meta mt-6 text-center text-ivory-muted">{SITE.tagline}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
