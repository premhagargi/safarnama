/** Shared loading skeletons aligned with the rounded .oxd-card and TripDetail layouts. */

export function TripListingSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh] py-12 lg:py-16" aria-busy="true" aria-label="Loading journeys">
      <div className="wrap grid gap-8">
        <div className="grid gap-3 max-w-2xl">
          <div className="oxd-skeleton h-3 w-36 rounded-full" />
          <div className="oxd-skeleton h-10 w-3/4 rounded-full" />
          <div className="oxd-skeleton h-4 w-full rounded-full" />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="oxd-skeleton h-11 flex-1 rounded-full" />
          <div className="oxd-skeleton h-11 w-28 rounded-full" />
        </div>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="oxd-card flex flex-col">
              <div className="oxd-card__media aspect-[4/3] w-full oxd-skeleton" />
              <div className="grid gap-2.5 px-2 pb-2 pt-3.5">
                <div className="flex justify-between">
                  <div className="oxd-skeleton h-4 w-16 rounded-full" />
                  <div className="oxd-skeleton h-4 w-14 rounded-full" />
                </div>
                <div className="oxd-skeleton h-6 w-4/5 rounded-full" />
                <div className="oxd-skeleton h-3.5 w-2/3 rounded-full" />
                <div className="mt-2 border-t border-paper-line pt-2.5 flex justify-between">
                  <div className="oxd-skeleton h-3.5 w-24 rounded-full" />
                  <div className="oxd-skeleton h-4 w-16 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TripDetailSkeleton() {
  return (
    <div className="surface-paper min-h-[85svh]" aria-busy="true" aria-label="Loading trip details">
      <div className="lg:wrap lg:pt-6">
        <div className="oxd-skeleton h-[46svh] min-h-[320px] max-h-[520px] w-full lg:h-[56svh] lg:rounded-3xl" />
      </div>
      <div className="relative z-10 -mt-6 rounded-t-[32px] bg-paper-50 pt-7 pb-12 lg:mt-0 lg:rounded-none lg:pt-8">
        <div className="wrap grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
          <div className="grid gap-5">
            <div className="oxd-skeleton h-3 w-40 rounded-full mx-auto lg:mx-0" />
            <div className="oxd-skeleton h-10 w-3/4 rounded-full mx-auto lg:mx-0" />
            <div className="oxd-skeleton h-20 w-full rounded-3xl" />
            <div className="oxd-skeleton h-40 w-full rounded-3xl" />
          </div>
          <div className="hidden lg:block">
            <div className="oxd-skeleton h-[420px] w-full rounded-3xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
