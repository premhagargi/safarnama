import { notFound } from "next/navigation";
import { STORIES } from "@/data/stories";
import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { storyCard } from "@/lib/og/cards";

export async function generateImageMetadata({ params }: { params: Promise<{ slug: string }> | { slug: string } }) {
  const { slug } = await params;
  const story = STORIES.find((s) => s.slug === slug);
  return [{ id: "card", alt: story ? `${story.title}, a story from One X Destiny` : "One X Destiny", size: OG_SIZE, contentType: OG_CONTENT_TYPE }];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const card = storyCard((await params).slug);
  if (!card) notFound();
  return renderCard(card);
}
