import { whatsappHref } from "@/lib/admin/ui/format";
import { Icon, type AdminIconName } from "./Icon";

/**
 * Call, WhatsApp and email as three thumb-sized buttons, the way a phone's own contact
 * card offers them. The number and address show in the line above, so the buttons say only what they do.
 */
export function ContactActions({
  phone,
  email,
  compact = false,
}: {
  phone?: string | null;
  email?: string | null;
  /** Round icon buttons only, for a row that already names the person. */
  compact?: boolean;
}) {
  const items: Array<{ key: string; href: string; icon: AdminIconName; label: string; external?: boolean }> = [];
  if (phone) {
    items.push({ key: "call", href: `tel:${phone}`, icon: "phone", label: "Call" });
    items.push({ key: "wa", href: whatsappHref(phone), icon: "message", label: "WhatsApp", external: true });
  }
  if (email) items.push({ key: "mail", href: `mailto:${email}`, icon: "mail", label: "Email" });
  if (items.length === 0) return null;
  if (compact) {
    return (
      <div className="flex gap-1.5">
        {items.map((it) => (
          <a
            key={it.key}
            href={it.href}
            aria-label={it.label}
            title={it.label}
            {...(it.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="grid h-9 w-9 place-items-center rounded-full bg-stone-100 text-stone-700 transition-colors hover:bg-stone-200 active:bg-stone-200"
          >
            <Icon name={it.icon} size={16} />
          </a>
        ))}
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      {items.map((it) => (
        <a
          key={it.key}
          href={it.href}
          {...(it.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-stone-100 text-[13px] font-medium text-stone-800 transition-colors hover:bg-stone-200 active:bg-stone-200 sm:flex-none sm:px-3.5"
        >
          <Icon name={it.icon} size={15} className="text-stone-600" />
          {it.label}
        </a>
      ))}
    </div>
  );
}

/** Two to four headline numbers at the top of a record, plain, side by side. */
export function SummaryFigures({ items }: { items: Array<{ label: string; value: string; tone?: "default" | "danger" }> }) {
  return (
    <dl className="grid gap-3 pb-3" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="truncate text-xs text-stone-500">{item.label}</dt>
          <dd className={`oxd-num mt-0.5 truncate text-[17px] font-semibold tracking-tight ${item.tone === "danger" ? "text-red-700" : "text-stone-900"}`}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
