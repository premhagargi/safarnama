import { Faq } from "@/components/ui/Faq";
import { CLUB_FAQS } from "@/data/club";

export function ClubFaq() {
  return (
    <section className="bg-paper-0 py-16 lg:py-28" aria-labelledby="faq-h">
      <div className="wrap grid gap-6 px-5 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 xl:px-14">
        <h2 id="faq-h" className="h-section text-ink">Questions about the club</h2>
        <Faq items={CLUB_FAQS} />
      </div>
    </section>
  );
}
