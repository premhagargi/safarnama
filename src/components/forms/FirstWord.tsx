import { EnquiryForm } from "./EnquiryForm";
import { SectionHead } from "@/components/ui/primitives";
import { enquiryPlaces, enquiryTrips } from "@/data/options";

/** "Get first word": the open-ended lead form, now a real submission to the inquiry inbox. */
export function FirstWord({ id = "first-word", title, intro }: { id?: string; title?: React.ReactNode; intro?: string }) {
  return (
    <section id={id} className="surface-paper section border-t border-paper-line" aria-labelledby={`${id}-title`}>
      <div className="wrap grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <SectionHead
          id={`${id}-title`}
          label="Get first word"
          title={title ?? <>New dates, <em className="font-normal italic">before anyone else.</em></>}
          intro={intro ?? "Tell us where you leave from and what you like. We’ll message you when a matching trip opens, and nothing else."}
        />
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-10">
          <EnquiryForm id={`${id}-form`} trips={enquiryTrips()} places={enquiryPlaces()} />
        </div>
      </div>
    </section>
  );
}
