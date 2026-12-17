import Image from "next/image";
import Link from "next/link";
import { merchPath, type MerchItem } from "@/data/merch";
import { rupees } from "@/lib/format";

/* Uneven heights give the columns their pin-board rhythm. */
const SHAPES = ["aspect-[3/4]", "aspect-square", "aspect-[2/3]", "aspect-[4/5]"];

export function MerchCard({ item, shape = 0, priority = false }: { item: MerchItem; shape?: number; priority?: boolean }) {
  return (
    <Link href={merchPath(item)} className="group mb-5 block break-inside-avoid lg:mb-7">
      <span className={`relative block overflow-hidden rounded-3xl bg-paper-100 ${SHAPES[shape % SHAPES.length]}`}>
        <Image
          src={item.images[0]}
          alt={item.name}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06] motion-reduce:transition-none"
        />
        <span aria-hidden="true" className="absolute inset-0 bg-ink/0 transition-colors duration-300 group-hover:bg-ink/25 group-focus-visible:bg-ink/25" />
        <span aria-hidden="true" className="absolute right-3 top-3 translate-y-1 rounded-full bg-crimson px-4 py-2 text-xs font-semibold text-ivory opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
          View
        </span>
      </span>
      <span className="flex items-start justify-between gap-3 px-1.5 pt-2.5">
        <span className="text-sm font-semibold leading-snug text-ink">{item.name}</span>
        <span className="font-price shrink-0 text-sm text-ink-muted">{rupees(item.price)}</span>
      </span>
    </Link>
  );
}
