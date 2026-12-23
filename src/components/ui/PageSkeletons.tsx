/**
 * Shared layout-matched loading skeletons for all public listing & detail routes,
 * plus `<SkeletonGate>` which ensures brief visible shimmer even on fast/static routes.
 */

export function TripCardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading trips">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="oxd-card flex flex-col">
          <div className="oxd-card__media aspect-[4/3] w-full oxd-skeleton" />
          <div className="grid gap-2.5 px-2 pb-2 pt-3.5">
            <div className="flex justify-between">
              <div className="oxd-skeleton h-4 w-16 rounded-full" />
              <div className="oxd-skeleton h-4 w-14 rounded-full" />
            </div>
            <div className="oxd-skeleton h-6 w-4/5 rounded-full" />
            <div className="oxd-skeleton h-3.5 w-2/3 rounded-full" />
            <div className="mt-2 flex justify-between border-t border-paper-line pt-2.5">
              <div className="oxd-skeleton h-3.5 w-24 rounded-full" />
              <div className="oxd-skeleton h-4 w-16 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TripListingSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh] py-10 lg:py-14" aria-busy="true" aria-label="Loading journeys">
      <div className="wrap grid gap-7">
        <div className="grid max-w-2xl gap-3 border-b border-paper-line pb-5">
          <div className="oxd-skeleton h-3 w-36 rounded-full" />
          <div className="oxd-skeleton h-9 w-3/4 rounded-full" />
          <div className="oxd-skeleton h-4 w-full rounded-full" />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="oxd-skeleton h-11 flex-1 rounded-full" />
          <div className="oxd-skeleton h-11 w-28 rounded-full" />
        </div>

        <TripCardSkeletonGrid count={6} />
      </div>
    </div>
  );
}

export function TripDetailSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh]" aria-busy="true" aria-label="Loading trip details">
      <div className="lg:mx-auto lg:w-full lg:max-w-[1200px] lg:px-6 lg:pt-6">
        <div className="px-5 py-3 lg:px-0 lg:pt-0">
          <div className="oxd-skeleton h-8 w-52 rounded-full" />
        </div>
        <div className="px-5 lg:px-0">
          <div className="oxd-skeleton h-[min(88vw,420px)] w-full rounded-3xl lg:h-[440px] lg:rounded-[28px]" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 px-5 pb-12 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-16 lg:px-0 lg:pt-12">
          <div className="grid gap-5">
            <div className="oxd-skeleton h-3 w-40 rounded-full" />
            <div className="oxd-skeleton h-14 w-3/4 rounded-full" />
            <div className="oxd-skeleton h-20 w-full rounded-3xl" />
            <div className="oxd-skeleton h-40 w-full rounded-3xl" />
          </div>
          <div className="hidden lg:block">
            <div className="oxd-skeleton h-[420px] w-full rounded-[28px]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DestinationsListingSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh] py-10 lg:py-14" aria-busy="true" aria-label="Loading destinations">
      <div className="wrap grid gap-12">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="grid items-center gap-8 border-t border-paper-line pt-10 first:border-t-0 first:pt-0 lg:grid-cols-12 lg:gap-16">
            <div className={`lg:col-span-7 ${i % 2 ? "lg:order-2" : ""}`}>
              <div className="oxd-card">
                <div className="oxd-card__media oxd-skeleton aspect-[16/11] w-full" />
              </div>
            </div>
            <div className={`grid gap-4 lg:col-span-5 ${i % 2 ? "lg:order-1" : ""}`}>
              <div className="oxd-skeleton h-12 w-24 rounded-2xl" />
              <div className="oxd-skeleton h-9 w-2/3 rounded-full" />
              <div className="oxd-skeleton h-3.5 w-1/2 rounded-full" />
              <div className="oxd-skeleton h-14 w-full rounded-2xl" />
              <div className="oxd-skeleton h-4 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DestinationDetailSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh]" aria-busy="true" aria-label="Loading destination details">
      <div className="oxd-skeleton h-[58svh] min-h-[360px] w-full" />
      <div className="wrap grid gap-10 py-12 lg:grid-cols-12">
        <div className="grid gap-4 lg:col-span-7">
          <div className="oxd-skeleton h-3 w-32 rounded-full" />
          <div className="oxd-skeleton h-9 w-4/5 rounded-full" />
          <div className="oxd-skeleton h-28 w-full rounded-3xl" />
        </div>
        <div className="lg:col-span-5">
          <div className="oxd-skeleton h-56 w-full rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

export function StoriesListingSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh] py-10 lg:py-14" aria-busy="true" aria-label="Loading stories">
      <div className="wrap grid gap-10 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="oxd-card flex flex-col">
            <div className="oxd-card__media oxd-skeleton aspect-[16/10] w-full" />
            <div className="grid gap-3 px-2 pb-2 pt-4">
              <div className="oxd-skeleton h-3 w-32 rounded-full" />
              <div className="oxd-skeleton h-7 w-4/5 rounded-full" />
              <div className="oxd-skeleton h-10 w-full rounded-2xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StoryDetailSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh]" aria-busy="true" aria-label="Loading story">
      <div className="oxd-skeleton h-[52svh] min-h-[340px] w-full" />
      <div className="wrap grid gap-12 py-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="mx-auto grid w-full max-w-[680px] gap-4">
          <div className="oxd-skeleton h-6 w-2/3 rounded-full" />
          <div className="oxd-skeleton h-24 w-full rounded-3xl" />
          <div className="oxd-skeleton h-24 w-full rounded-3xl" />
        </div>
        <div className="oxd-skeleton h-72 w-full rounded-3xl" />
      </div>
    </div>
  );
}

export function BookingPageSkeleton() {
  const bar = "oxd-skeleton rounded-full";
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16 xl:gap-24" aria-busy="true" aria-label="Loading booking form">
      <div className="grid content-start gap-11 lg:gap-14">
        <div className="oxd-block -mx-5 h-[13.5rem] bg-sky-soft md:-mx-8 lg:mx-0 lg:h-[9.5rem]" />
        {[3, 4].map((rows) => (
          <div key={rows} className="grid gap-4">
            <div className={`${bar} h-6 w-32`} />
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className={`${bar} h-14 w-full`} />
            ))}
          </div>
        ))}
      </div>
      <div className="oxd-skeleton hidden h-[30rem] w-full rounded-[32px] lg:block" />
    </div>
  );
}

export function SearchPageSkeleton() {
  return (
    <div className="bg-paper-50 text-ink" aria-busy="true" aria-label="Loading trip search">
      {/* Mobile skeleton (< 768px) */}
      <div className="md:hidden min-h-[100svh] px-4 pt-3.5 pb-6 flex flex-col gap-3">
        <div className="oxd-skeleton h-9 w-20 rounded-full" />
        <div className="flex items-center gap-2.5">
          <div className="oxd-skeleton h-12 flex-1 rounded-2xl" />
          <div className="oxd-skeleton h-12 w-12 shrink-0 rounded-2xl" />
        </div>
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="oxd-skeleton h-8 w-20 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="mt-4 grid gap-3">
          <div className="oxd-skeleton h-6 w-36 rounded-full" />
          <div className="flex gap-3.5 overflow-hidden">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="oxd-card w-[75vw] max-w-[292px] shrink-0">
                <div className="oxd-card__media aspect-[4/3.6] w-full oxd-skeleton" />
                <div className="grid gap-2 px-2 pb-2 pt-3">
                  <div className="oxd-skeleton h-4 w-2/3 rounded-full" />
                  <div className="oxd-skeleton h-5 w-1/2 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop skeleton (>= 768px) */}
      <div className="hidden md:block">
        <section className="surface-paper border-b border-paper-line pt-28 pb-10">
          <div className="wrap grid gap-6">
            <div className="flex items-center justify-between">
              <div className="oxd-skeleton h-4 w-28 rounded-full" />
              <div className="oxd-skeleton h-4 w-32 rounded-full" />
            </div>
            <div className="grid gap-2">
              <div className="oxd-skeleton h-3.5 w-24 rounded-full" />
              <div className="oxd-skeleton h-11 w-80 rounded-full" />
              <div className="oxd-skeleton h-4 w-64 rounded-full" />
            </div>
            <div className="oxd-skeleton h-28 w-full rounded-3xl" />
          </div>
        </section>
        <section className="surface-paper py-14">
          <div className="wrap grid gap-7">
            <div className="flex items-center justify-between border-b border-paper-line pb-5">
              <div className="oxd-skeleton h-6 w-40 rounded-full" />
              <div className="oxd-skeleton h-9 w-36 rounded-full" />
            </div>
            <TripCardSkeletonGrid count={6} />
          </div>
        </section>
      </div>
    </div>
  );
}
