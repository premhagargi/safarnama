import Link from "next/link";
import { customerHref, customerSearchHref } from "@/lib/admin/ui/record-links";
import { Icon } from "@/components/admin/ui/Icon";

/** Link to a customer's profile; falls back to a filtered customer search when only the email is known. */
export function CustomerLink({ id, email, label }: { id?: string | null; email: string; label?: string }) {
  return (
    <Link
      href={id ? customerHref(id) : customerSearchHref(email)}
      className="inline-flex max-w-full items-center gap-1 rounded text-[13px] font-medium text-brand-crimson-deep hover:underline"
    >
      <Icon name="user" size={13} className="shrink-0" />
      <span className="truncate">{label ?? "Open customer profile"}</span>
    </Link>
  );
}
