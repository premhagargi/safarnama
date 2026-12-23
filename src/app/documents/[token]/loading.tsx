/** Shown the moment the documents page is opened, shaped like the page, while the booking is checked. */
import { DocumentsBar } from "@/components/documents/DocumentsBar";

export default function Loading() {
  return (
    <>
      <DocumentsBar bookingNumber={null} />
      <section
        className="surface-paper min-h-[calc(100svh-4rem)] py-10 sm:py-14"
        aria-busy="true"
        aria-label="Opening your travel documents"
      >
        <div className="wrap">
          <div className="mx-auto grid max-w-2xl gap-8">
            <div className="grid gap-3">
              <div className="h-10 w-4/5 animate-pulse rounded-xl bg-paper-100 motion-reduce:animate-none" />
              <div className="h-4 w-full animate-pulse rounded bg-paper-100 motion-reduce:animate-none" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-paper-100 motion-reduce:animate-none" />
            </div>
            <div className="grid gap-4">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-3xl border border-paper-line bg-paper-0 p-5"
                >
                  <div className="grid flex-1 gap-2">
                    <div className="h-5 w-40 animate-pulse rounded bg-paper-100 motion-reduce:animate-none" />
                    <div className="h-4 w-24 animate-pulse rounded bg-paper-100 motion-reduce:animate-none" />
                  </div>
                  <div className="h-11 w-32 animate-pulse rounded-full bg-paper-100 motion-reduce:animate-none" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
