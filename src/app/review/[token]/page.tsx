import type { Metadata } from "next";
import Link from "next/link";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { getPrisma } from "@/lib/prisma";
import { readReviewToken } from "@/lib/reviews/link";
import { findReviewBooking, reviewEligibility, tripNameOf } from "@/lib/reviews/eligibility";
import { GOOGLE_REVIEWS } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Review your trip",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // the address is a private key
};

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid justify-items-start gap-5">
      <h1 className="t-display-m text-ink">{title}</h1>
      <p className="measure text-ink-soft">{children}</p>
      <Link href="/support/" className="btn btn-ghost-paper">
        Get in touch
      </Link>
    </div>
  );
}

async function load(token: string) {
  const bookingNumber = readReviewToken(token);
  const prisma = getPrisma();
  if (!bookingNumber || !prisma) return null;
  const booking = await findReviewBooking(prisma, bookingNumber);
  if (!booking) return null;
  return { booking, review: await prisma.review.findUnique({ where: { bookingId: booking.id } }) };
}

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await load(token);

  let content: React.ReactNode;
  if (!found) {
    content = (
      <Message title="This link doesn't work any more">
        It may have expired, or part of it got cut off. Ask us for a new one and we&rsquo;ll send it.
      </Message>
    );
  } else {
    const { booking, review } = found;
    const can = reviewEligibility(booking);
    const tripName = tripNameOf(booking.package.slug, booking.package.name);
    if (!can.ok) {
      content = <Message title={can.code === "NOT_ENDED" ? "Enjoy the trip first" : "There's nothing to review here"}>{can.message}</Message>;
    } else if (review?.status === "APPROVED") {
      content = (
        <Message title="Your review is on the site">
          Thank you for writing about {tripName}. It can&rsquo;t be changed from here now, so write to us if something needs fixing.
        </Message>
      );
    } else {
      content = (
        <ReviewForm
          token={token}
          tripName={tripName}
          editing={review !== null}
          googleUrl={GOOGLE_REVIEWS?.write ?? null}
          draft={{
            rating: review?.rating ?? 0,
            body: review?.body ?? "",
            displayName: review?.displayName ?? booking.leadName.trim().split(/\s+/)[0],
            publishConsent: review?.publishConsent ?? false,
          }}
        />
      );
    }
  }
  return (
    <section className="surface-paper section">
      <div className="wrap">
        <div className="mx-auto max-w-2xl">{content}</div>
      </div>
    </section>
  );
}
