import { BookingPageSkeleton } from "@/components/ui/PageSkeletons";

export default function Loading() {
  return (
    <section className="surface-paper pb-20 lg:pb-28 lg:pt-10">
      <div className="wrap px-5 md:px-8 xl:px-14">
        <BookingPageSkeleton />
      </div>
    </section>
  );
}
