import type { Metadata } from "next";
import Link from "next/link";
import { DocumentForm } from "@/components/documents/DocumentForm";
import { getPrisma } from "@/lib/prisma";
import { piiReady } from "@/lib/pii";
import { readDocsToken } from "@/lib/documents/link";
import { docLabel, KEEP_DAYS_AFTER_TRIP } from "@/lib/documents/rules";
import { canCollect, findDocBooking, tripOf } from "@/lib/documents/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your travel documents",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // the address is a private key
};

async function load(token: string) {
  const bookingNumber = readDocsToken(token);
  const prisma = getPrisma();
  if (!bookingNumber || !prisma || !piiReady()) return null;
  const booking = await findDocBooking(prisma, bookingNumber);
  if (!booking || !canCollect(booking)) return null;
  const docs = await prisma.travellerDocument.findMany({
    where: { bookingId: booking.id, purgedAt: null },
    select: { travellerIndex: true, docType: true, last4: true, status: true, note: true },
  });
  return { booking, docs };
}

export default async function DocumentsPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await load(token);
  return (
    <section className="surface-paper section">
      <div className="wrap">
        <div className="mx-auto max-w-2xl">
          {!found ? (
            <div className="grid justify-items-start gap-5">
              <h1 className="t-display-m text-ink">This link isn&rsquo;t open</h1>
              <p className="measure text-ink-soft">The trip may have started, the booking may have changed, or part of the address got cut off. Write to us and we&rsquo;ll sort it out.</p>
              <Link href="/support/" className="btn btn-ghost-paper">
                Get in touch
              </Link>
            </div>
          ) : (
            <div className="grid gap-8">
              <div className="grid gap-3">
                <h1 className="t-display-m text-ink">Documents for {tripOf(found.booking).name}</h1>
                <p className="measure text-ink-soft">
                  {tripOf(found.booking).passportOnly ? "This trip leaves India, so we need each traveller's passport." : "We need an ID for each traveller to arrange stays and permits. Please don't use Aadhaar."}
                </p>
                <p className="measure t-body-sm text-ink-muted">
                  Details and photos are encrypted, seen only by our team when arranging your trip, and deleted {KEEP_DAYS_AFTER_TRIP} days after you return.
                </p>
              </div>
              <ol className="grid gap-4">
                {Array.from({ length: found.booking.travellers }, (_, i) => {
                  const doc = found.docs.find((d) => d.travellerIndex === i);
                  return (
                    <li key={i}>
                      <DocumentForm
                        token={token}
                        index={i}
                        title={i === 0 ? `${found.booking.leadName} (lead)` : `Traveller ${i + 1}`}
                        defaultName={i === 0 ? found.booking.leadName : ""}
                        passportOnly={tripOf(found.booking).passportOnly}
                        saved={doc ? { label: docLabel(doc.docType), last4: doc.last4, status: doc.status, note: doc.note } : null}
                        startOpen={found.booking.travellers === 1 && !doc}
                      />
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
