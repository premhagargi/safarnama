import { haptic } from "~/lib/haptics";
import { savedStore, withSaved, withoutSaved } from "~/lib/saved";
import { RoundButton } from "~/ui/Button";
import { toast } from "~/ui/toast";

/** Answers at once. Taking a trip off the list offers a way back instead of asking first. */
export function toggleSaved(slug: string, place: string) {
  const before = savedStore.get();
  haptic.tick();
  if (before.includes(slug)) {
    savedStore.set(withoutSaved(before, slug));
    toast(`${place} is off your saved trips`, { label: "Undo", run: () => savedStore.set(before) });
  } else {
    savedStore.set(withSaved(before, slug));
  }
}

export function SaveButton({ slug, place, on }: { slug: string; place: string; on: "page" | "photo" | "row" }) {
  const saved = savedStore.useValue().includes(slug);
  return <RoundButton icon="saved" filled={saved} selected={saved} on={on} label={saved ? `${place} is saved. Remove it` : `Save ${place}`} onPress={() => toggleSaved(slug, place)} />;
}
