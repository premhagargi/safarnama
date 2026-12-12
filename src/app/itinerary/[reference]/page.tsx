import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getPrisma } from "@/lib/prisma";
import { COOKIE_NAME, verifyToken } from "@/lib/auth";
import { findShared } from "@/lib/itinerary/public";
import { toPublic } from "@/lib/itinerary/server";
import { GuestItinerary } from "@/components/itinerary/GuestItinerary";

export const dynamic = "force-dynamic";
// The link carries the guest's key, so it never goes out as a referrer.
export const metadata: Metadata = { title: "Your itinerary", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ reference: string }>; searchParams: Promise<{ t?: string | string[] }> };

export default async function ItineraryPage({ params, searchParams }: Props) {
  const { reference } = await params;
  const { t } = await searchParams;
  const token = typeof t === "string" ? t : null;
  const prisma = getPrisma();
  const row = prisma ? await findShared(prisma, decodeURIComponent(reference), token).catch(() => null) : null;
  if (!prisma || !row || !token) return <NotOpen />;

  // The team opening the link from the CRM isn't the guest reading it.
  const jar = await cookies();
  const viewer = jar.get(COOKIE_NAME)?.value ? verifyToken(jar.get(COOKIE_NAME)!.value) : null;
  if (viewer?.role !== "ADMIN" && viewer?.role !== "SUPER_ADMIN") {
    const now = new Date();
    await prisma.itinerary
      .update({ where: { id: row.id }, data: { viewCount: { increment: 1 }, lastViewedAt: now, ...(row.firstViewedAt ? {} : { firstViewedAt: now }) } })
      .catch(() => undefined);
  }

  return <GuestItinerary initial={toPublic(row)} token={token} />;
}

function NotOpen() {
  return (
    <main className="surface-paper min-h-[70svh] py-20">
      <div className="wrap grid max-w-xl gap-4">
        <p className="t-meta text-brass">Itinerary</p>
        <h1 className="t-heading-l text-ink">This link doesn&rsquo;t open a plan</h1>
        <p className="text-[1.0625rem] text-ink-muted">
          It may have been replaced with a newer one, or copied without its end. Ask the person who sent it for a fresh link.
        </p>
        <p>
          <Link href="/" className="btn btn-ghost-paper">
            Go to the home page
          </Link>
        </p>
      </div>
    </main>
  );
}
