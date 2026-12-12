import type { Metadata } from "next";
import Link from "next/link";
import { UnsubscribePanel } from "@/components/newsletter/UnsubscribePanel";

export const metadata: Metadata = {
  title: "Email preferences",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ s?: string }>;
}) {
  const { token } = await params;
  const { s } = await searchParams;
  return (
    <main className="surface-paper flex min-h-[100svh] flex-col bg-paper-50 text-ink">
      <header className="wrap flex items-center border-b border-paper-line py-6">
        <Link
          href="/"
          className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-[0.2em] text-ink transition-colors hover:text-crimson"
        >
          ONE-X-DESTINY
        </Link>
      </header>
      <section className="wrap my-auto py-16">
        <div className="mx-auto max-w-md">
          <UnsubscribePanel token={token} sendId={typeof s === "string" ? s : undefined} />
        </div>
      </section>
    </main>
  );
}
