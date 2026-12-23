import { BookingPageSkeleton } from "@/components/ui/PageSkeletons";

export default function Loading() {
  return (
    <section className="surface-paper section !pt-10">
      <div className="wrap grid gap-10">
        <div className="grid gap-3">
          <div className="oxd-skeleton h-4 w-48 rounded-full" />
          <div className="oxd-skeleton h-9 w-64 rounded-full" />
        </div>
        <BookingPageSkeleton />
      </div>
    </section>
  );
}
