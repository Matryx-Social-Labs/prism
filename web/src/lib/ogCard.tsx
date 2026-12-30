import type { ReactNode } from "react";

import { ORIGINS, type Origin } from "@/lib/coverage";
import { shortDate, istTime } from "@/lib/dateline";
import { clusters } from "@/lib/graphemes";
import { SCRIPT_RANGES, detectScript } from "@/lib/languages";
import { MARK_BAND, MARK_BOX, MARK_TRIANGLE, SPECTRUM_STOPS } from "@/lib/mark";
import { OG_COLORS, OG_SANS, bodyStack, displayStack } from "@/lib/ogFonts";

/** The mark as PrismMark draws it, for the card renderer: a solid triangle on the spectrum bar. */
export function PrismMarkSvg({ size, ink }: { size: number; ink: string }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${MARK_BOX} ${MARK_BOX}`} fill="none">
      <path d={MARK_TRIANGLE} fill={ink} />
      <rect x={MARK_BAND.x} y={MARK_BAND.y} width={MARK_BAND.width} height={MARK_BAND.height} fill="url(#sp)" />
      <defs>
        <linearGradient id="sp" x1="0" y1="0" x2="1" y2="0">
          {SPECTRUM_STOPS.map((s) => <stop key={s.color} offset={s.offset} stopColor={s.color} />)}
        </linearGradient>
      </defs>
    </svg>
  );
}

const c = OG_COLORS;

export type CardFormat = "og" | "portrait" | "story";

/** Native pixels. Keep Story content clear of both platform overlays. */
export const FORMATS = {
  og: { width: 1200, height: 630, pad: [54, 72, 54] },
  portrait: { width: 1080, height: 1350, pad: [98, 76, 98] },
  story: { width: 1080, height: 1920, pad: [260, 76, 346] },
} as const;

/** The legend's slot names, as the card prints them (short: the bar sits beside them). */
const SLOT: Record<Origin, string> = { national: "national", intl: "international", regional: "Indian-language", wire: "wire" };

/** Characters as a reader counts them: a conjunct with its vowel sign, an emoji with its skin tone (not Intl.Segmenter, which cuts "ಪ್ರ" at the virama). */
const glyphs = clusters;

/** How far back a cut looks for the end of a word before it cuts inside one. */
const WORD_BACKUP = 15;

/**
 * Cut to n characters, between whole characters (a cut by UTF-16 unit split क्षि or an
 * emoji's surrogate pair), at the end of a word when one ends near the cut.
 */
export function fit(s: string, n: number): string {
  const g = glyphs(s);
  if (g.length <= n) return s;
  const cut = g.slice(0, n - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 && space >= cut.length - WORD_BACKUP ? cut.slice(0, space) : cut).join("").trimEnd()}…`;
}

/**
 * How each script's record text is set against Latin: `w`, a grapheme's width
 * against Newsreader's letter (measured on Takumi renders of a news headline
 * per script, 600); `size`, against the Latin step; `lead`, its line height
 * (globals.css sets Indic headlines at 1.35; Nastaliq's tails and dots, which
 * ran into the next line at 1.8, need 2.2). Latin keeps each block's own.
 */
const INDIC = { size: 0.9, lead: 1.35 };
const SCRIPT: Record<string, { w: number; size: number; lead: number }> = {
  hi: { w: 1.22, ...INDIC }, bn: { w: 1.52, ...INDIC }, gu: { w: 1.48, ...INDIC }, pa: { w: 1.42, ...INDIC }, or: { w: 1.62, ...INDIC },
  kn: { w: 1.59, ...INDIC }, te: { w: 1.73, ...INDIC }, ta: { w: 2.42, ...INDIC }, ml: { w: 2.37, ...INDIC },
  ur: { w: 0.94, size: 0.75, lead: 2.2 },
};
/** The metrics of the script most of a block's letters are in: an English headline on an Urdu outlet's record stays Latin (none). */
const metricsOf = (text: string) => SCRIPT[detectScript(text) ?? ""];
const isUrdu = (text: string) => detectScript(text) === "ur";
/** How far past its line boxes Nastaliq's tails and strokes reach, in ems. */
const NASTALIQ_REACH = 0.3;

const URDU = SCRIPT_RANGES.find(([, lang]) => lang === "ur")![0].source;
const URDU_RUN = new RegExp(`${URDU}+(?:\\s+${URDU}+)*`, "g");
/**
 * An Urdu name inside a left-to-right line, isolated (RLI … PDI): otherwise the
 * bidi algorithm carries the digits after it into its run, and "روزنامہ جنگ · 3
 * reports" prints as "3 · روزنامہ جنگ reports". The two marks draw nothing.
 */
const isolateUrdu = (text: string) => text.replace(URDU_RUN, (run) => `\u2067${run}\u2069`);

/** Urdu is set from the right; the card's frame (lockup, path, bar, legend) stays left to right. */
const side = (text: string): { direction?: "rtl" } => (isUrdu(text) ? { direction: "rtl" } : {});

/** A block of record text in its own script's face, size, line height and side. Only Latin is tracked in. */
function recordStyle(text: string, latinSize: number, latinLeading: number, tracking = 0) {
  const m = metricsOf(text);
  const fontSize = latinSize * (m?.size ?? 1);
  // Nastaliq reaches past its line boxes: tails below the last line, keheh's stroke past the right edge.
  const reach = isUrdu(text) ? NASTALIQ_REACH * fontSize : 0;
  // An unbroken token (a URL, a long compound) breaks, as the page's h1 does, rather than running off the card.
  return {
    fontFamily: displayStack(text), fontSize, lineHeight: m?.lead ?? latinLeading, letterSpacing: m ? 0 : tracking * fontSize, overflowWrap: "anywhere" as const,
    ...side(text), paddingBottom: reach, paddingRight: reach,
  };
}
type BlockStyle = ReturnType<typeof recordStyle>;

/** A block's length in Latin letters of the same width: a 77-grapheme Tamil headline sets as wide as 186 letters. */
const span = (text: string) => glyphs(text).length * (metricsOf(text)?.w ?? 1);

/** How many of a block's lines fit in `room` layout px: the line clamp that keeps it off what sits below. */
const linesIn = (room: number, st: BlockStyle) => Math.max(1, Math.floor((room - st.paddingBottom) / (st.fontSize * st.lineHeight)));

export type Tally = { counts: Record<Origin, number>; outlets: number; languages: string[] };

/**
 * Coverage as the card counts it: distinct mastheads per slot (The Hindu's six
 * state feeds count once), so the legend adds up to the outlet count beside
 * it; languages by how many reports carry them, most first.
 */
export function tally(list: { publisher?: string | null; source_slug?: string; origin?: string | null; language?: string | null }[]): Tally {
  const counts: Record<Origin, number> = { national: 0, intl: 0, regional: 0, wire: 0 };
  const seen = new Set<string>();
  const langs = new Map<string, number>();
  // A fallback slug can identify a feed but never establish its language.
  const registered = list.some((o) => o.publisher);
  for (const o of list) {
    const l = o.language ?? (o.publisher ? "en" : null);
    if (l) langs.set(l, (langs.get(l) ?? 0) + 1);
    const key = registered ? o.publisher : o.source_slug;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (o.origin && o.origin in counts) counts[o.origin as Origin] += 1;
  }
  return { counts, outlets: seen.size, languages: [...langs].sort((a, b) => b[1] - a[1]).map(([l]) => l) };
}

/** 25 SEPT 14:02 IST — a card is cached for days, so a time always carries its day. */
export const stamp = (iso: string) => `${shortDate(iso)} ${istTime(iso)} IST`;

/**
 * The quote card's check line. "Word for word" is true of the ARTICLE — the
 * check (enrichment/claims.py) asks whether these words are in it — so it
 * holds for every quote the record prints; over an outlet's own translation
 * the card says so instead, and never "word for word" on its own. Words an
 * Indian-language article reported ("X said that…") are its report of what
 * was said, and the card says that.
 */
export const quoteCheckLine = (translated: boolean, reported = false) =>
  reported
    ? translated
      ? "Checked against the article · reported speech, not a quote · the outlet translated these words"
      : "Checked against the article · its report of what was said, not a quote"
    : translated ? "Checked against the article · the outlet translated these words" : "Word for word, checked against the article";

/** The site card's words: the promise, and what the product is, in one sentence (the landing's subhead). */
export const SITE_HEADLINE = "Follow the story, not the headlines.";
export const SITE_LINE = "One page per story from the outlets Prism monitors, in English and Indian languages: who said what, word for word, and who covered it. Free to read.";
/** og:image:alt for the site card: what it prints, nothing more. */
export const SITE_ALT = `readPrism.news: ${SITE_HEADLINE} ${SITE_LINE}`;

export const CARD_TEXT = [
  "Prism readprism.news Story: Verified Grouping under review Read the original reports",
  ...Object.values(SLOT), quoteCheckLine(true), quoteCheckLine(false), quoteCheckLine(false, true), quoteCheckLine(true, true), "…",
].join(" ");

type PaperProps = {
  format: CardFormat;
  path?: string;
  kicker?: ReactNode;
  speaker?: string;
  title: string;
  credit?: string;
  foot: string;
  counts?: Tally["counts"];
  quote?: boolean;
  reported?: boolean;
};

/** Keep provenance and the destination outside the headline's wrapping box. */
function Paper({ format, path, kicker, speaker, title, credit, foot, counts, quote, reported }: PaperProps) {
  const { width, height, pad: [top, inset, bottom] } = FORMATS[format];
  const tall = format !== "og";
  const mark = tall ? 76 : 58;
  const small = tall ? 38 : 27;
  const measure = width - 2 * inset;
  const slots = ORIGINS.map((key) => ({ key, n: counts?.[key] ?? 0 })).filter(({ n }) => n > 0);
  const legend = slots.map(({ key, n }) => `${n} ${SLOT[key]}`).join(" · ");
  // Never abbreviate an address into a different one. Long identifiers stay
  // in the page's canonical link, leaving only the domain on the image.
  const address = "readprism.news" + (path && path.length <= 28 && /^\/[a-z0-9/-]+$/i.test(path) ? path : "");
  const stacked = tall || span(foot) + address.length > 69;
  const footSize = tall ? 35 : 25;
  const footLines = Math.max(1, Math.min(4, Math.ceil(span(foot) * footSize * .59 / measure)));
  const footHeight = (footLines + Number(stacked)) * footSize * 1.32 + (tall ? 46 : 24) + (legend ? (tall ? 60 : 40) : 0);
  const creditLines = credit ? Math.min(3, Math.ceil(span(credit) * small * .58 / measure)) : 0;
  // Speakers may need several lines on a portrait. Do not fit a name as
  // if it were an optional one-line story label.
  const nameSize = speaker && span(speaker) * small * .6 > 2 * measure ? (tall ? 30 : 23) : small;
  const kickerLines = speaker ? Math.min(3, Math.ceil(span(speaker) * nameSize * .64 / measure)) : Number(!!kicker);
  const gap = tall ? 32 : 14;
  const room = height - top - bottom - mark - footHeight - gap * 2
    - (kickerLines ? gap + kickerLines * nameSize * 1.4 : 0) - (credit ? gap + creditLines * small * 1.4 : 0);
  const steps = quote ? (tall ? [74, 66, 58, 50, 44] : [50, 46, 42, 38, 34])
    : (tall ? [108, 96, 86, 76, 66, 56, 48] : [76, 68, 60, 54, 48, 42, 38]);
  const styles = steps.map((step) => recordStyle(title, step, quote ? 1.12 : 1.06, quote ? -.019 : -.035));
  const length = span(title);
  const fits = (style: BlockStyle) => length * style.fontSize * .56 <= measure * linesIn(room, style);
  const style = styles.find(fits) ?? styles[styles.length - 1];
  const right = isUrdu(title);
  const label = { fontSize: small, lineHeight: 1.4, textAlign: right ? "right" : "left", overflowWrap: "anywhere" } as const;
  return (
    <div style={{ display: "flex", flexDirection: "column", width, height, padding: `${top}px ${inset}px ${bottom}px`,
      background: c.ground, color: c.ink, fontFamily: OG_SANS }}>
      <div style={{ display: "flex", alignItems: "center", height: mark, gap: 9, flexShrink: 0 }}>
        <PrismMarkSvg size={mark} ink={c.ink} />
        <span style={{ fontSize: tall ? 65 : 48, lineHeight: 1, fontWeight: 600, letterSpacing: -1.9 }}>Prism</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap }}>
        {(speaker || kicker) && <span style={{ ...label, display: "block", fontWeight: 600, fontSize: nameSize,
          fontFamily: speaker ? bodyStack(speaker) : OG_SANS, lineClamp: kickerLines }}>{speaker || kicker}</span>}
        <div style={{ display: "block", ...style, fontStyle: quote && !reported && !metricsOf(title) ? "italic" : "normal",
          fontWeight: quote ? 400 : 600, lineClamp: linesIn(room, style) }}>{title}</div>
        {credit && <div style={{ ...label, display: "block", fontFamily: bodyStack(credit), lineClamp: creditLines }}>{isolateUrdu(credit)}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexShrink: 0, gap: tall ? 14 : 8 }}>
        {legend ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", height: 6, gap: 3 }}>
              {slots.map(({ key, n }) => <div key={key} style={{ flexGrow: n, flexBasis: 0, height: 6, background: c.coverage[key] }} />)}
            </div>
            <span style={{ fontSize: tall ? 26 : 21, lineHeight: 1.3 }}>{legend}</span>
          </div>
        ) : <div style={{ display: "flex", height: 2, background: c.line }} />}
        <div style={{ display: "flex", flexDirection: stacked ? "column" : "row", justifyContent: "space-between",
          gap: tall ? 14 : 8, paddingTop: tall ? 10 : 6, fontSize: footSize, lineHeight: 1.32 }}>
          <div style={{ display: "block", fontFamily: bodyStack(foot), fontWeight: 600, overflowWrap: "anywhere", lineClamp: footLines }}>{isolateUrdu(foot)}</div>
          <span style={{ flexShrink: 0 }}>{address}</span>
        </div>
      </div>
    </div>
  );
}

export function StoryCard({ path, status, meta = [], story, headline, byline, tally: t, count, format = "og" }: {
  format?: CardFormat;
  path: string;
  status?: string;
  meta?: string[];
  story?: string | null;
  headline: string;
  byline?: string;
  tally: Tally;
  count: string;
}) {
  // Keep an Urdu name (including embedded numbers) together after the Latin label.
  const kicker = story ? <><span style={{ fontFamily: OG_SANS }}>Story: </span><span style={{ fontFamily: bodyStack(story) }}>
    {isUrdu(story) ? `\u2067${story}\u2069` : isolateUrdu(story)}</span></> : status;
  return <Paper format={format} path={path} kicker={kicker} title={headline}
    credit={byline ?? meta.filter(Boolean).join(" · ").toUpperCase()} foot={count} counts={t.counts} />;
}

export function QuoteCard({ path, quote, speaker, role, meta, translated, reported = false, format = "og" }: {
  format?: CardFormat;
  path: string;
  quote: string;
  speaker: string;
  role?: string | null;
  meta: string[];
  translated: boolean;
  reported?: boolean;
}) {
  // Reserve both quotation marks before fitting a verbatim excerpt. Reported
  // speech carries neither the marks nor the italic treatment.
  const words = fit(quote, Math.floor((format === "og" ? 180 : 240) / (metricsOf(quote)?.w ?? 1)));
  const credit = [quoteCheckLine(translated, reported), role].filter(Boolean).join(" · ");
  return <Paper format={format} path={path} quote reported={reported}
    speaker={speaker}
    title={reported ? words : `“${words}”`} credit={credit} foot={meta.filter(Boolean).join(" · ")} />;
}

export function SiteCard({ headline, line, format = "og" }: { headline: string; line: string; format?: CardFormat }) {
  return <Paper format={format} title={headline} credit={line} foot="Read the original reports" />;
}

export type Figure = { n: number; label: string };

export function CollectionCard({ path, meta, title, line, figures, format = "og" }: {
  path: string;
  meta: string[];
  title: string;
  line?: string | null;
  figures: Figure[];
  format?: CardFormat;
}) {
  const foot = figures.map(({ n, label }) => `${n.toLocaleString("en-IN")} ${label}`).join(" · ");
  return <Paper format={format} path={path} kicker={meta.filter(Boolean).join(" · ")} title={title}
    credit={line ?? undefined} foot={foot} />;
}
