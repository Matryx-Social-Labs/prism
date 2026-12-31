import type { ClipOut } from "@/lib/api";
import { sentences } from "@/lib/sentences";

type Cue = { word: string; start: number; end: number; before: string };

/** The window text can contain punctuation and passages absent from the
 * word list. Keep those as plain text. Never interpolate a missing time. */
export function clipTranscript(clip: ClipOut) {
  const words = (clip.words ?? []).filter(([word, start, end]) =>
    word.trim() && start >= clip.start_s && start < clip.end_s && end >= start && Number.isFinite(end));
  const text = clip.text || words.map(([word]) => word).join(" ");
  const cues: Cue[] = [];
  const markers: number[] = [];
  const starts = new Set<number>();
  let cursor = 0;
  for (const sentence of sentences(text)) {
    const offset = text.indexOf(sentence, cursor);
    if (offset < 0) continue;
    starts.add(offset);
    cursor = offset + sentence.length;
  }
  cursor = 0;
  for (const [raw, start, end] of words) {
    if (start < (cues.at(-1)?.start ?? clip.start_s)) continue;
    const word = raw.trim();
    // A partial match inside another word is not evidence of its timing.
    let at = text.indexOf(word, cursor);
    while (at !== -1 && (/[\p{L}\p{M}\p{N}]$/u.test(text.slice(0, at)) ||
      /^[\p{L}\p{M}\p{N}]/u.test(text.slice(at + word.length)))) {
      at = text.indexOf(word, at + 1);
    }
    if (at < 0) continue;
    if (starts.has(at) && start > clip.start_s) markers.push(start);
    cues.push({ word, start, end: Math.min(end, clip.end_s), before: text.slice(cursor, at) });
    cursor = at + word.length;
  }
  return { cues, markers, tail: text.slice(cursor), text };
}
