import type { FaqItem } from "@/data/types";
import { Icon } from "./Icon";

/** Native <details> accordion: keyboard and screen-reader friendly with no JS. */
export function Faq({
  items,
  tone = "paper",
  icon = "plus",
}: {
  items: FaqItem[];
  tone?: "paper" | "night";
  icon?: "plus" | "chevron";
}) {
  const line = tone === "paper" ? "border-paper-line/70" : "border-night-line";
  return (
    <div className={`border-t ${line}`}>
      {items.map((f) => (
        <details key={f.q} className={`acc group border-b ${line}`}>
          <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-6 py-4 text-left text-lg font-semibold leading-snug tracking-[-0.01em]">
            <span>{f.q}</span>
            <Icon
              name={icon}
              size={18}
              className={`flex-none ${icon === "plus" ? "acc-icon" : "transition-transform group-open:rotate-180"} ${
                tone === "paper" ? "text-ink-muted" : "text-ivory-muted"
              }`}
            />
          </summary>
          <p className={`measure pb-6 text-base leading-relaxed ${tone === "paper" ? "text-ink-muted" : "text-ivory-muted"}`}>{f.a}</p>
        </details>
      ))}
    </div>
  );
}
