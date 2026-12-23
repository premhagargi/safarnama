import { useLocalSearchParams } from "expo-router";
import { Gallery } from "~/features/gallery/Gallery";
import { useCatalogue } from "~/lib/catalogue";

export default function GalleryScreen() {
  const { slug, at } = useLocalSearchParams<{ slug: string; at?: string }>();
  const { data } = useCatalogue();
  const trip = data?.trips.find((t) => t.slug === slug);
  if (!trip) return null;
  const start = Math.min(Math.max(0, Number(at) || 0), trip.photos.length - 1);
  return <Gallery trip={trip} start={start} />;
}
