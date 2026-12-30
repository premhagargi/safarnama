import { haptic } from "~/lib/haptics";
import { savedStore } from "~/lib/saved";
import { restoreSaved, setSaved } from "~/lib/savedSync";
import { savedTrip, unsavedTrip } from "./notify/looked";
import { RoundButton } from "~/ui/Button";
import { toast } from "~/ui/toast";

/** Answers at once. Taking a trip off the list offers a way back instead of asking first. */
export function toggleSaved(slug: string, place: string) {
  const before = savedStore.get();
  haptic.tick();
  const on = !before.includes(slug);
  setSaved(slug, on);
  if (on) return savedTrip(slug, place);
  unsavedTrip(slug);
  toast(`${place} is off your saved trips`, { label: "Undo", run: () => (restoreSaved(before, slug), savedTrip(slug, place)) });
}

export function SaveButton({ slug, place, on }: { slug: string; place: string; on: "page" | "photo" | "row" }) {
  const saved = savedStore.usePart((list) => list.includes(slug));
  return <RoundButton icon="saved" filled={saved} selected={saved} on={on} label={saved ? `${place} is saved. Remove it` : `Save ${place}`} onPress={() => toggleSaved(slug, place)} />;
}
