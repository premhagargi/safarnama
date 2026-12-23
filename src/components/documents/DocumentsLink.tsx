"use client";

import Link, { useLinkStatus } from "next/link";
import { Spinner } from "@/components/ui/Spinner";

/**
 * The way into a booking's documents page. A client-side link, so the page's
 * own loading screen shows at once, and the button says it's opening while
 * the server checks the booking (it can't be cached: it's private).
 */
export function DocumentsLink({ href, label, className }: { href: string; label: string; className: string }) {
  return (
    <Link href={href} prefetch={false} className={className}>
      <Label label={label} />
    </Link>
  );
}

function Label({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      {pending ? <Spinner size={14} className="shrink-0" /> : null}
      <span>{pending ? "Opening" : label}</span>
    </>
  );
}
