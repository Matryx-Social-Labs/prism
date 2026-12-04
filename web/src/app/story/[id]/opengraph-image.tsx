import { cardImage, storyCard } from "@/lib/cards";

// Social card for a shared /story/<id> link (share cards v3; lib/cards): the
// story it belongs to, the headline at poster scale and its byline, the
// coverage bar in the outlets' slot colours with its counts, who reported it.
// No publisher photograph, ever.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A Prism record's share card: the story it belongs to, its headline and whose words the headline is, and its coverage bar with how many outlets reported it, in how many languages.";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  return cardImage(storyCard((await params).id, "og"), "og");
}
