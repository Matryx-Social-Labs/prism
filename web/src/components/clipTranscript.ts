import type { ClipOut } from "@/lib/api";
import { sentences } from "@/lib/sentences";

type Cue = { word: string; start: number; end: number; before: string };

// Compare whole words, keeping the original spelling and punctuation for display.
function key(word: string) {
  return word.trim().replace(/^\p{P}+|\p{P}+$/gu, "").normalize().toLowerCase();
}

/** Find the earliest and latest possible placements in cue order. Repeated
 * words between those bounds need independent evidence from an adjacent
 * matched cue. A tie stays untimed rather than borrowing a later timestamp. */
function align(tokens: string[], words: string[]) {
  function scan(reverse: boolean) {
    let cursor = reverse ? tokens.length : -1;
    const indices = new Array<number>(words.length).fill(-1);
    for (let n = 0; n < words.length; n++) {
      if (reverse && cursor === 0) break;
      const i = reverse ? words.length - n - 1 : n;
      const at = reverse
        ? tokens.lastIndexOf(words[i], cursor - 1)
        : tokens.indexOf(words[i], cursor + 1);
      indices[i] = at;
      if (at >= 0) cursor = at;
    }
    return indices;
  }

  const first = scan(false);
  const last = scan(true);
  const certain = first.map((at, i) => at === last[i] ? at : -1);
  return certain.map((at, i) => {
    if (at >= 0 || first[i] < 0 || first[i] >= last[i]) return at;
    const after = certain[i - 1] >= 0 && first[i] === certain[i - 1] + 1;
    const before = certain[i + 1] >= 0 && last[i] === certain[i + 1] - 1;
    if (after === before) return -1;
    return after ? first[i] : last[i];
  });
}

/** The window text can contain passages absent from the word list.
 * Keep those as plain text. Never interpolate a missing time. */
export function clipTranscript(clip: ClipOut) {
  const words = (clip.words ?? []).filter(([word, start, end]) =>
    word.trim() && start >= clip.start_s && start < clip.end_s && end >= start && Number.isFinite(end));
  const text = clip.text || words.map(([word]) => word).join(" ");
  const cues: Cue[] = [];
  const markers: number[] = [];
  if (!words.length) return { cues, markers, tail: text, text };

  // A sentence can start without intervening whitespace, e.g. after a danda.
  const starts = [0];
  let cursor = 0;
  for (const sentence of sentences(text)) {
    const offset = text.indexOf(sentence, cursor);
    if (offset < 0) continue;
    if (offset > 0) starts.push(offset);
    cursor = offset + sentence.length;
  }
  const tokens = starts.flatMap((start, i) => {
    const matches = text.slice(start, starts[i + 1]).matchAll(/\S+/gu);
    return Array.from(matches, match => ({
      word: match[0], at: start + match.index, key: key(match[0]),
    })).filter(token => token.key);
  });
  const matches = align(tokens.map(token => token.key), words.map(([raw]) => key(raw)));
  cursor = 0;
  for (const [i, position] of matches.entries()) {
    if (position < 0) continue;
    const [, start, end] = words[i];
    const { at, word } = tokens[position];
    if (at < cursor || start < (cues.at(-1)?.start ?? clip.start_s)) continue;
    if (starts.includes(at) && start > clip.start_s) markers.push(start);
    cues.push({ word, start, end: Math.min(end, clip.end_s), before: text.slice(cursor, at) });
    cursor = at + word.length;
  }
  return { cues, markers, tail: text.slice(cursor), text };
}
