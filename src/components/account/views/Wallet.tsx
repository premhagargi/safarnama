"use client";

import { HouseIcon as Icon } from "@/components/ui/house-icons/HouseIcon";
import { rupees } from "@/lib/format";
import { useWallet } from "../data";
import { copy, formatDate, LoadError, Loading, PageTitle, SectionTitle } from "../ui";

export function Wallet() {
  const { data: wallet, isPending, isError, refetch } = useWallet();

  if (isPending || isError) {
    return (
      <>
        <PageTitle title="Wallet" />
        {isPending ? <Loading /> : <LoadError onRetry={() => void refetch()} />}
      </>
    );
  }

  const now = new Date().toISOString();
  const coupons = wallet.coupons.filter((c) => !c.isRedeemed && (!c.expiresAt || c.expiresAt > now));

  return (
    <>
      <PageTitle title="Wallet" />
      <div className="grid max-w-2xl gap-8">
        <div className="rounded-[1.75rem] bg-honey-soft p-6 text-ink sm:p-8">
          <p className="text-base text-ink-soft">Travel credit</p>
          <p className="mt-1 tnum text-[clamp(2.5rem,11vw,3.5rem)] font-bold leading-none tracking-[-0.035em]">{rupees(wallet.creditBalance)}</p>
          <p className="mt-8 text-base font-semibold">{wallet.tier}</p>
          <button type="button" onClick={() => copy(wallet.memberNumber, "Member number")} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-base text-ink-soft tnum">
            {wallet.memberNumber}
            <Icon name="copy" size={16} />
          </button>
        </div>

        {coupons.length ? (
          <section>
            <SectionTitle>Vouchers</SectionTitle>
            <ul className="divide-y divide-paper-line">
              {coupons.map((c) => (
                <li key={c.code} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5 first:pt-0">
                  <span className="min-w-0 flex-[1_1_14rem]">
                  <p className="font-semibold">{c.title}</p>
                  <p className="mt-1 text-[0.9375rem] text-ink-soft">
                    {c.discountType === "PERCENT" ? `${c.discountValue}% off` : `${rupees(c.discountValue)} off`}
                    {c.minOrderValue ? ` on bookings over ${rupees(c.minOrderValue)}` : ""}
                    {c.expiresAt ? `, until ${formatDate(c.expiresAt)}` : ""}
                  </p>
                  </span>
                  <button type="button" onClick={() => copy(c.code, "Code")} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-paper-100 px-4 text-[0.9375rem] font-semibold tracking-[0.02em] text-ink transition-colors hover:bg-paper-line">
                    {c.code}
                    <Icon name="copy" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <SectionTitle>Activity</SectionTitle>
          <ul className="divide-y divide-paper-line">
            {wallet.ledger.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-4">
                <span className="min-w-0">
                  <span className="block text-base">{item.title}</span>
                  <span className="mt-0.5 block text-[0.9375rem] text-ink-muted">{formatDate(item.date)}</span>
                </span>
                <span className={`shrink-0 whitespace-nowrap tnum text-base font-semibold ${item.type === "CREDIT" ? "text-ok-paper" : "text-ink"}`}>
                  {item.type === "CREDIT" ? "+" : "−"}
                  {rupees(item.amount)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
