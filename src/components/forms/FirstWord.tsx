import { PlaceholderForm } from "./PlaceholderForm";
import { ORIGINS } from "@/data/origins";
import { SectionHead } from "@/components/ui/primitives";

/** "Get first word" — the homepage lead form (plan §3 section 9). Static preview. */
export function FirstWord({ id = "first-word", title, intro }: { id?: string; title?: React.ReactNode; intro?: string }) {
  return (
    <section id={id} className="surface-paper section border-t border-paper-line" aria-labelledby={`${id}-title`}>
      <div className="wrap grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <SectionHead
          id={`${id}-title`}
          label="Get first word"
          title={title ?? <>New dates, <em className="font-normal italic">before anyone else.</em></>}
          intro={
            intro ??
            "Tell us where you leave from and what you like. We’ll message you when a matching trip opens — and nothing else."
          }
        />
        <div className="rise border border-paper-line bg-paper-0 p-6 sm:p-10">
          <PlaceholderForm
            id={`${id}-form`}
            submitLabel="Get first word"
            fields={[
              { kind: "text", name: "name", label: "Your name", autoComplete: "name", half: true },
              { kind: "tel", name: "phone", label: "Phone number", autoComplete: "tel", half: true },
              { kind: "select", name: "city", label: "Your city", options: ORIGINS.map((o) => o.name).concat("Somewhere else") },
              { kind: "check", name: "consent", label: "ONEX may contact me about new trips." },
              { kind: "check", name: "whatsapp", label: "Send me trip updates on WhatsApp.", optional: true },
            ]}
          />
        </div>
      </div>
    </section>
  );
}
