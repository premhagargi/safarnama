import { Spot } from "@/components/art/Spot";
import type { Metadata } from "next";
import Link from "next/link";
import { DocumentForm } from "@/components/documents/DocumentForm";
import { getPrisma } from "@/lib/prisma";
import { piiReady } from "@/lib/pii";
import { bookingRefOf, docsPath, isPlainRef } from "@/lib/documents/link";
import { redirect } from "next/navigation";
import { DocumentsBar } from "@/components/documents/DocumentsBar";
import { docLabel, KEEP_DAYS_AFTER_TRIP } from "@/lib/documents/rules";
import {
  canCollect,
  findDocBooking,
  isBookingOwner,
  maskEmail,
  tripOf,
} from "@/lib/documents/service";
import { cookies } from "next/headers";
import { COOKIE_NAME, customerFromCookie } from "@/lib/auth";
import { DocumentsGate } from "@/components/documents/DocumentsGate";
import { PhotoGuide } from "@/components/documents/PhotoGuide";
import { OPEN_DAYS, uploadWindow } from "@/lib/documents/window";
import { visaRuleOf } from "@/lib/visas/service";
import { VisaPanel } from "@/components/visas/VisaPanel";
import { VisaRuleCard } from "@/components/visas/VisaRuleCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Passports and visas",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // the address is a private key
};

async function load(token: string) {
  const bookingNumber = bookingRefOf(token);
  const prisma = getPrisma();
  if (!bookingNumber || !prisma || !piiReady()) return null;
  const booking = await findDocBooking(prisma, bookingNumber);
  if (!booking || !canCollect(booking)) return null;
  // The link alone shows nothing: only the account that made the booking sees or sends passports.
  const auth = customerFromCookie((await cookies()).get(COOKIE_NAME)?.value);
  if (!isBookingOwner(booking, auth)) {
    const owner = await prisma.user.findUnique({
      where: { id: booking.userId },
      select: { email: true },
    });
    return {
      gate: auth ? ("other" as const) : ("signin" as const),
      hint: maskEmail(owner?.email ?? booking.leadEmail),
      tripName: tripOf(booking).name,
    };
  }
  const docs = await prisma.travellerDocument.findMany({
    where: { bookingId: booking.id, purgedAt: null },
    select: {
      travellerIndex: true,
      docType: true,
      last4: true,
      status: true,
      note: true,
    },
  });
  const rule = visaRuleOf(booking);
  // Until the visa tables are added to this database, the page still works without them.
  const visas =
    rule && rule.route !== "NONE"
      ? await prisma.travellerVisa
          .findMany({
            where: { bookingId: booking.id, purgedAt: null },
            select: { travellerIndex: true, status: true, note: true },
          })
          .catch(() => null)
      : [];
  const window = await uploadWindow(prisma, booking);
  return { gate: null, booking, docs, rule, visas, window };
}

export default async function DocumentsPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: param } = await params;
  // Older emails carried a signed token in the address. Send them to the plain one.
  if (!isPlainRef(param)) {
    const ref = bookingRefOf(param);
    if (ref) redirect(docsPath(ref));
  }
  const token = decodeURIComponent(param).trim().toUpperCase();
  const found = await load(token);
  return (
    <>
      <DocumentsBar
        bookingNumber={
          found && !found.gate ? found.booking.bookingNumber : null
        }
      />
      <section className="surface-paper min-h-[calc(100svh-4rem)] py-10 sm:py-14">
        <div className="wrap">
          <div className="mx-auto max-w-2xl">
            {!found ? (
              <div className="grid justify-items-start gap-5">
                <h1 className="t-display-m text-ink">
                  This link isn&rsquo;t open
                </h1>
                <p className="measure text-ink-soft">
                  The trip may have started, the booking may have changed, or
                  part of the address got cut off. Write to us and we&rsquo;ll
                  sort it out.
                </p>
                <Link href="/support/" className="btn btn-ghost-paper">
                  Get in touch
                </Link>
              </div>
            ) : found.gate ? (
              <DocumentsGate
                mode={found.gate}
                accountHint={found.hint}
                tripName={found.tripName}
              />
            ) : (
              <div className="grid gap-8">
                <div className="grid gap-3">
                  {found.window.state === "done" ? <Spot name="docs_received" className="max-w-[200px]" /> : null}
                  <h1 className="t-display-m text-ink">
                    Passports
                    {found.rule && found.rule.route !== "NONE"
                      ? " and visas"
                      : ""}{" "}
                    for {tripOf(found.booking).name}
                  </h1>
                  <p className="measure text-ink-soft">
                    {tripOf(found.booking).passportOnly
                      ? "This trip leaves India, so we need each traveller's passport."
                      : "We need an ID for each traveller to arrange stays and permits. Please don't use Aadhaar."}
                  </p>
                  <p className="measure t-body-sm text-ink-muted">
                    Details and photos are encrypted, seen only by our team when
                    arranging your trip, and deleted {KEEP_DAYS_AFTER_TRIP} days
                    after you return.
                  </p>
                  {found.window.state === "open" && (
                    <PhotoGuide visaPhoto={found.rule?.route === "TEAM"} bookingNumber={found.booking.bookingNumber} closesAt={found.window.closesAt.getTime()} />
                  )}
                </div>
                {found.window.state === "expired" && (
                  <div role="status" className="grid gap-3 rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6">
                    <h2 className="text-lg font-semibold text-ink">This page has closed</h2>
                    <p className="measure text-ink-soft">
                      To keep passports safe, uploads stay open for {OPEN_DAYS} days after we send the link. Ask us and we&rsquo;ll send you a fresh one. Anything you already sent is safe with us.
                    </p>
                    <Link href={`/support/?booking=${encodeURIComponent(found.booking.bookingNumber)}&from=documents`} className="btn btn-crimson justify-self-start">
                      Ask for a fresh link
                    </Link>
                  </div>
                )}
                {found.rule && (
                  <VisaRuleCard
                    rule={found.rule}
                    tripStart={tripOf(found.booking).dates!.start}
                    allSent={found.window.state === "done"}
                    closed={found.window.state === "expired"}
                  />
                )}
                <ol className="grid gap-4">
                  {Array.from({ length: found.booking.travellers }, (_, i) => {
                    const doc = found.docs.find((d) => d.travellerIndex === i);
                    return (
                      <li key={i}>
                        <DocumentForm
                          token={token}
                          index={i}
                          title={
                            i === 0
                              ? `${found.booking.leadName} (lead)`
                              : `Traveller ${i + 1}`
                          }
                          defaultName={i === 0 ? found.booking.leadName : ""}
                          passportOnly={tripOf(found.booking).passportOnly}
                          saved={
                            doc
                              ? {
                                  label: docLabel(doc.docType),
                                  last4: doc.last4,
                                  status: doc.status,
                                  note: doc.note,
                                }
                              : null
                          }
                          startOpen={found.window.state === "open" && found.booking.travellers === 1 && !doc}
                          readOnly={found.window.state !== "open"}
                        >
                          {found.rule &&
                          found.rule.route !== "NONE" &&
                          found.visas ? (
                            <VisaPanel
                              token={token}
                              index={i}
                              route={found.rule.route}
                              country={found.rule.country}
                              readOnly={found.window.state !== "open"}
                              status={
                                found.visas.find((v) => v.travellerIndex === i)
                                  ?.status ?? "NOT_STARTED"
                              }
                              note={
                                found.visas.find((v) => v.travellerIndex === i)
                                  ?.note ?? null
                              }
                            />
                          ) : null}
                        </DocumentForm>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
