import Image from "next/image";
import Link from "next/link";
import { merchPath, type MerchItem } from "@/data/merch";
import { rupees } from "@/lib/format";

export function MerchCard({ item, priority = false }: { item: MerchItem; priority?: boolean }) {
  return (
    <Link href={merchPath(item)} className="group grid gap-3">
      <span className="relative block aspect-[3/4] overflow-hidden bg-paper-100">
        <Image
          src={item.images[0]}
          alt={item.name}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      </span>
      <span className="grid gap-0.5 px-0.5">
        <span className="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-ink group-hover:text-crimson">{item.name}</span>
        <span className="font-price text-[0.875rem] text-ink-muted">{rupees(item.price)}</span>
      </span>
    </Link>
  );
}
