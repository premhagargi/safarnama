"use client";

import { HouseIcon as Icon } from "@/components/ui/house-icons/HouseIcon";
import { rupees } from "@/lib/format";
import { useWallet } from "../data";
import { copy, formatDate, LoadError, Loading, PageTitle, SectionTitle } from "../ui";

export function Wallet() {
  const { data: wallet, isPending, isError, error, isFetching, refetch } = useWallet();

  if (isPending || isError) {
    return (
      <>
        <PageTitle title="Wallet" />
        {isPending ? <Loading /> : <LoadError what="your wallet" error={error} retrying={isFetching} onRetry={() => void refetch()} />}
      </>
    );
  }

  const now = new Date().toISOString();
  const coupons = wallet.coupons.filter((c) => !c.isRedeemed && (!c.expiresAt || c.expiresAt > now));

  return (
    <>
      <PageTitle title="Wallet" />
      <div className="grid max-w-2xl gap-8">
        <div className="rounded-3xl bg-night-900 p-6 text-ivory">
          <p className="text-sm text-ivory-muted">Travel credit</p>
          <p className="mt-1 font-price text-4xl font-semibold">{rupees(wallet.creditBalance)}</p>
          <p className="mt-6 text-sm text-ivory-muted">{wallet.tier}</p>
          <button type="button" onClick={() => copy(wallet.memberNumber, "Member number")} className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-mono font-bold">
            {wallet.memberNumber}
            <Icon name="copy" size={16} />
          </button>
        </div>

        {coupons.length ? (
          <section>
            <SectionTitle>Vouchers</SectionTitle>
            <ul className="grid gap-3">
              {coupons.map((c) => (
                <li key={c.code} className="rounded-3xl border border-paper-line bg-paper-0 p-5">
                  <p className="font-semibold">{c.title}</p>
                  <p className="text-sm text-ink-muted">
                    {c.discountType === "PERCENT" ? `${c.discountValue}% off` : `${rupees(c.discountValue)} off`}
                    {c.minOrderValue ? ` on bookings over ${rupees(c.minOrderValue)}` : ""}
                    {c.expiresAt ? ` · until ${formatDate(c.expiresAt)}` : ""}
                  </p>
                  <button type="button" onClick={() => copy(c.code, "Code")} className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-dashed border-crimson px-4 font-mono text-sm font-bold text-crimson">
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
          {wallet.ledger.length === 0 ? (
            <p className="text-sm text-ink-soft">Credit you earn or spend on trips shows up here, with the date.</p>
          ) : null}
          <ul className="divide-y divide-paper-line">
            {wallet.ledger.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-4">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{item.title}</span>
                  <span className="block text-sm text-ink-muted">{formatDate(item.date)}</span>
                </span>
                <span className={`font-price font-bold ${item.type === "CREDIT" ? "text-ok-paper" : "text-ink"}`}>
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
