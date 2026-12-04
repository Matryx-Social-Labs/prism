import type { ReactNode } from "react";

import { Check } from "@/components/icons";
import { ORIGINS, type Origin } from "@/lib/coverage";
import { shortDate, istTime } from "@/lib/dateline";
import { SCRIPT_RANGES, detectScript } from "@/lib/languages";
import { MARK_BAND, MARK_BOX, MARK_TRIANGLE, SPECTRUM_STOPS } from "@/lib/mark";
import { OG_COLORS, OG_DISPLAY, OG_MONO, OG_SANS, bodyStack, displayStack } from "@/lib/ogFonts";

// Share cards v3 (Claude Design, outside/ShareCards.html): 1200 × 630, the
// record's voices, a 3px rule under the masthead, the coverage bar in its slot
// colours with its counts, the path the card opens. Never a photograph.
// The same cards come in Instagram's shapes too (/card/<format>/…, for the
// founders' Marketing page): laid out on a narrower canvas and scaled up, so
// every size, rule and face in the design holds at every shape.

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

/** A card's size in pixels, how much its layout is scaled up to fill it, its
 *  padding (top, sides, bottom) on the layout's own scale, and how much larger
 *  its headline is set, since a tall card has the height for it. */
export const FORMATS: Record<CardFormat, { width: number; height: number; scale: number; pad: [number, number, number]; display: number }> = {
  // The link preview: WhatsApp, X, LinkedIn, iMessage.
  og: { width: 1200, height: 630, scale: 1, pad: [56, 72, 60], display: 1 },
  // An Instagram post, 4:5.
  portrait: { width: 1080, height: 1350, scale: 1.25, pad: [64, 56, 72], display: 1.2 },
  // An Instagram Story, 9:16: Instagram's own bars cover about the top 250 and
  // the bottom 340 pixels, so the card keeps to the middle.
  story: { width: 1080, height: 1920, scale: 1.35, pad: [200, 56, 270], display: 1.3 },
};

/** The longest path the masthead prints; a longer one (a record's id) is left
 *  off rather than cut: noise at a preview's size, and the lockup is the address. */
const PATH_MAX = 28;

/** The width inside the sides, on the layout's scale (1056 on the link card). */
const innerWidth = (format: CardFormat) => FORMATS[format].width / FORMATS[format].scale - 2 * FORMATS[format].pad[1];

/** The legend's slot names, as the card prints them (short: the bar sits beside them). */
const SLOT: Record<Origin, string> = { national: "national", intl: "international", regional: "Indian-language", wire: "wire" };

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** Characters as a reader counts them: a conjunct with its vowel sign, an emoji with its skin tone. */
const glyphs = (s: string) => [...graphemes.segment(s)].map((g) => g.segment);

/** How far back a cut looks for the end of a word before it cuts inside one. */
const WORD_BACKUP = 15;

/**
 * Cut to n characters, between graphemes (a cut by UTF-16 unit split क्षि or an
 * emoji's surrogate pair), at the end of a word when one ends near the cut.
 */
export function fit(s: string, n: number): string {
  const g = glyphs(s);
  if (g.length <= n) return s;
  const cut = g.slice(0, n - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 && space >= cut.length - WORD_BACKUP ? cut.slice(0, space) : cut).join("").trimEnd()}…`;
}

const monoStack = (text: string) => `${OG_MONO.split(",")[0]}, ${bodyStack(text)}`;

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

const leading = (text: string, latin: number) => metricsOf(text)?.lead ?? latin;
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

// The card's measures in layout px, named once: the JSX sets them, and the
// headline's room is what they leave, so a clamped headline never reaches the bar.
const MASTHEAD = { mark: 36, pad: 22, rule: 3 };
/** The trending card's meta line: the pill is 20px type at line height 1, 9px padding and a 2px border. */
const META = { gap: 36, height: 42 };
const ROUTE = { gap: 22, line: 44, labelGap: 6, label: 22 };
/** A one-line label's line height. */
const LINE_LEAD = 1.3;
/** The record card's lines, sized to be read in a WhatsApp preview (about 0.28× the card). */
const RECORD = { story: { size: 26, gap: 30 }, byline: { size: 24, gap: 12 }, headlineGap: 22, headlineTop: 34 };
/** The coverage block: the bar (the one-source edge adds 4px padding and a 2px border each side), the legend rows, air above it. */
const COVERAGE = { bar: 22, dashed: 12, gap: 14, rowGap: 10, lead: 1.25, clear: 24 };
/** The legend's type: its slot names, their counts, and the count line. */
const LEGEND = { record: { label: 26, number: 27, count: 32 }, trending: { label: 21, number: 22, count: 24 } };
/** Rows the legend and count may wrap to: four slots and the count take two on the link card, three on the narrower tall ones. */
const LEGEND_ROWS: Record<CardFormat, number> = { og: 2, portrait: 3, story: 3 };
/** The longest quote the card prints, in Latin letters' width. */
const QUOTE_MAX = 240;
/** The quote card's speaker, provenance and check lines, under the quote. */
const QUOTE_FOOT = 170;

/** The layout px between the masthead's rule and the foot of the card. */
const textRoom = (format: CardFormat) => {
  const f = FORMATS[format];
  return f.height / f.scale - f.pad[0] - f.pad[2] - (MASTHEAD.mark + MASTHEAD.pad + MASTHEAD.rule);
};

const coverageHeight = (format: CardFormat, record: boolean, single: boolean) => {
  const rows = LEGEND_ROWS[format];
  const row = LEGEND[record ? "record" : "trending"].count * COVERAGE.lead;
  return COVERAGE.bar + (single ? COVERAGE.dashed : 0) + COVERAGE.gap + rows * row + (rows - 1) * COVERAGE.rowGap + COVERAGE.clear;
};

export type Tally = { counts: Record<Origin, number>; outlets: number; languages: string[] };

/**
 * Coverage as the card counts it: distinct mastheads per slot (The Hindu's six
 * state feeds count once), so the legend adds up to the outlet count beside
 * it; languages by how many reports carry them, most first.
 */
export function tally(list: { publisher?: string | null; origin?: string | null; language?: string | null }[]): Tally {
  const counts: Record<Origin, number> = { national: 0, intl: 0, regional: 0, wire: 0 };
  const seen = new Set<string>();
  const langs = new Map<string, number>();
  for (const o of list) {
    const l = o.language ?? "en";
    langs.set(l, (langs.get(l) ?? 0) + 1);
    if (!o.publisher || seen.has(o.publisher)) continue;
    seen.add(o.publisher);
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
    ? "Checked against the article · its report of what was said, not a quote"
    : translated ? "Checked against the article · the outlet translated these words" : "Word for word, checked against the article";

export type PillSpec = { label: string; dashed?: boolean; check?: boolean };

function Pill({ label, dashed, check, small }: PillSpec & { small?: boolean }) {
  const color = dashed ? c.inkMuted : c.ink;
  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: 8, flexShrink: 0, fontFamily: OG_SANS, fontSize: small ? 17 : 20, fontWeight: 600,
        lineHeight: 1, letterSpacing: 0, color, border: `2px ${dashed ? "dashed" : "solid"} ${color}`, borderRadius: 2, padding: small ? "6px 10px" : "9px 14px",
      }}
    >
      {check && <Check size={22} />}
      <span>{label}</span>
    </div>
  );
}

/**
 * The frame every card shares: the ground, the lockup (readPrism.news, Brand's
 * tonal frame), the path, the 3px rule. The lockup already carries the host, so
 * the mono line prints only the path (screens/Wordmark.html); the site card has none.
 */
function Frame({ path, ink, format = "og", children }: { path?: string; ink?: boolean; format?: CardFormat; children: ReactNode }) {
  const fg = ink ? c.onInk : c.ink;
  const quiet = { fontWeight: 400, color: ink ? c.onInkMuted : c.inkFaint };
  const f = FORMATS[format];
  const ground = ink ? c.inkGround : c.ground;
  const card = (
    <div
      style={{
        width: f.width / f.scale, height: f.height / f.scale, display: "flex", flexDirection: "column", background: ground, color: fg,
        padding: `${f.pad[0]}px ${f.pad[1]}px ${f.pad[2]}px`, ...(f.scale === 1 ? {} : { transform: `scale(${f.scale})`, transformOrigin: "top left" }),
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 15, paddingBottom: MASTHEAD.pad, borderBottom: `${MASTHEAD.rule}px solid ${fg}` }}>
        <PrismMarkSvg size={MASTHEAD.mark} ink={fg} />
        <div style={{ display: "flex", fontFamily: OG_DISPLAY, fontSize: 34, fontWeight: 600, letterSpacing: -0.34, lineHeight: 1 }}>
          <span style={quiet}>read</span><span>Prism</span><span style={quiet}>.news</span>
        </div>
        {path && path.length <= PATH_MAX && (
          <span style={{ marginLeft: "auto", fontFamily: OG_MONO, fontSize: 20, letterSpacing: 0.4, opacity: 0.72 }}>{path}</span>
        )}
      </div>
      {children}
    </div>
  );
  return f.scale === 1 ? card : <div style={{ width: f.width, height: f.height, display: "flex", background: ground }}>{card}</div>;
}

function MetaLine({ pill, parts, top = META.gap }: { pill?: PillSpec | null; parts: string[]; top?: number }) {
  const text = parts.filter(Boolean).join(" · ").toUpperCase();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: top, fontFamily: monoStack(text), fontSize: 21, letterSpacing: 0.63, color: c.inkMuted }}>
      {pill && <Pill {...pill} />}
      {text && <span>{text}</span>}
    </div>
  );
}

/** The coverage bar at poster scale, its legend of counts, and the count line on the right. */
function CoverageBlock({ counts, count, record, single, width }: { counts: Record<Origin, number>; count: string; record?: boolean; single?: boolean; width: number }) {
  const parts = ORIGINS.map((k) => [k, counts[k]] as const).filter(([, n]) => n > 0);
  const type = LEGEND[record ? "record" : "trending"];
  const bar = (
    <div style={{ display: "flex", gap: 6, height: COVERAGE.bar, width: single ? 220 : width }}>
      {parts.map(([k, n]) => <div key={k} style={{ flexGrow: n, flexBasis: 0, height: COVERAGE.bar, borderRadius: 2, background: c.coverage[k] }} />)}
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
      {/* One source so far: a dashed edge round the bar (the design's outline, offset 4). */}
      {single ? <div style={{ display: "flex", alignSelf: "flex-start", margin: "0 0 0 -6px", padding: 4, border: `2px dashed ${c.inkFaint}` }}>{bar}</div> : bar}
      {/* Wraps rather than overflows: "k of n monitored outlets" beside four slots is wider than the card. */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 26, rowGap: COVERAGE.rowGap, marginTop: COVERAGE.gap, fontFamily: OG_SANS, fontSize: type.label, lineHeight: COVERAGE.lead, color: c.inkMuted }}>
        {parts.map(([k, n]) => (
          <div key={k} style={{ display: "flex", alignItems: "center" }}>
            <div style={{ width: 14, height: 14, borderRadius: 2, background: c.coverage[k], marginRight: 8 }} />
            <span style={{ fontFamily: OG_MONO, fontSize: type.number, fontWeight: 600, color: c.ink, marginRight: 6 }}>{n}</span>
            <span>{SLOT[k]}</span>
          </div>
        ))}
        {/* The record's count is a sentence, so the reading voice; a bare count line is provenance, so mono. */}
        <span style={{ marginLeft: "auto", fontFamily: record ? OG_SANS : OG_MONO, fontSize: type.count, fontWeight: 600, color: c.ink }}>{count}</span>
      </div>
    </div>
  );
}

/**
 * A verified arc's route: one station per development, in order, the latest
 * filled. Labelled with the day only — a development's title is prose and has
 * no place in the provenance voice — every station when they fit, else the ends.
 */
function RouteLine({ dates, width }: { dates: string[]; width: number }) {
  const n = dates.length;
  const step = (width - 24) / (n - 1);
  const r = n > 12 ? 7 : 11;
  const day = (i: number) => shortDate(dates[i]).toUpperCase();
  // A day is printed once: stations that share it read as one run of dots.
  const labelled: number[] = [];
  for (const i of n <= 6 ? dates.map((_, k) => k) : [0, n - 1]) if (!labelled.length || day(i) !== day(labelled[labelled.length - 1])) labelled.push(i);
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: ROUTE.gap }}>
      <svg width={width} height={ROUTE.line} viewBox={`0 0 ${width} ${ROUTE.line}`}>
        <line x1={12} y1={ROUTE.line / 2} x2={width - 12} y2={ROUTE.line / 2} stroke={c.ink} strokeWidth={5} />
        {dates.map((_, i) =>
          i === n - 1 ? (
            <circle key={i} cx={12 + i * step} cy={ROUTE.line / 2} r={r + 1} fill={c.ink} />
          ) : (
            <circle key={i} cx={12 + i * step} cy={ROUTE.line / 2} r={r} fill={c.ground} stroke={c.ink} strokeWidth={4} />
          ),
        )}
      </svg>
      <div style={{ display: "flex", position: "relative", height: ROUTE.label, marginTop: ROUTE.labelGap, fontFamily: OG_MONO, fontSize: 17, color: c.inkMuted }}>
        {labelled.map((i) => (
          <span key={i} style={i === n - 1 ? { position: "absolute", right: 0 } : { position: "absolute", left: i * step }}>
            {day(i)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The record voice's size steps; a long headline steps down until its lines fit (the line clamp is the backstop). */
const STEPS = [66, 60, 54, 50, 46, 42, 38];
/** Newsreader 600's letter, in ems: with `span`, how wide a headline sets. */
const LATIN_EM = 0.442;
/** The share of a line's width its words fill once they wrap. */
const WRAP = 0.9;

/** The headline's style: its length's step, or the largest smaller one at which its lines fit the room. */
function headlineStyle(headline: string, format: CardFormat, room: number, steps: number[]) {
  const n = span(headline);
  const styles = steps.map((step) => recordStyle(headline, FORMATS[format].display * step, 1.06, -0.022));
  const lines = (st: BlockStyle) => Math.ceil((n * LATIN_EM * st.fontSize) / (innerWidth(format) * WRAP));
  return styles.find((st) => lines(st) * st.fontSize * st.lineHeight + st.paddingBottom <= room) ?? styles[styles.length - 1];
}

/** The layout px the headline may fill: the card less every other part, by the measures the JSX sets. */
function headlineRoom(format: CardFormat, has: { meta: boolean; story: boolean; byline: boolean; route: boolean; record: boolean; single: boolean }) {
  const line = (l: { size: number; gap: number }) => l.gap + l.size * LINE_LEAD;
  return textRoom(format) - coverageHeight(format, has.record, has.single)
    - (has.meta ? META.gap + META.height : 0) - (has.story ? line(RECORD.story) : 0) - (has.meta || has.story ? RECORD.headlineGap : RECORD.headlineTop)
    - (has.byline ? line(RECORD.byline) : 0) - (has.route ? ROUTE.gap + ROUTE.line + ROUTE.labelGap + ROUTE.label : 0);
}

/** One line of the record card's reading voice: muted, ellipsised, on the headline's side. */
const recordLine = ({ size, gap }: { size: number; gap: number }, right: boolean) =>
  ({ display: "block", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", fontSize: size, lineHeight: LINE_LEAD, marginTop: gap, color: c.inkMuted, textAlign: right ? "right" : "left" }) as const;

/**
 * A record or a trending group: a trending group's status pill and mono meta
 * line, a record's story line, the headline in the record voice and a record's
 * byline under it, a verified arc's route, the counted bar. The headline is
 * printed whole unless it cannot fit; then its last line ends in an ellipsis.
 */
export function StoryCard({ path, pill, meta = [], story, headline, byline, tally: t, count, record = false, single = false, route, format = "og" }: {
  format?: CardFormat;
  path: string;
  pill?: PillSpec | null;
  meta?: string[];
  /** The name of the story the record belongs to. */
  story?: string | null;
  headline: string;
  /** Whose words the headline is (lib/headline), as the record page prints it under its h1. */
  byline?: string;
  tally: Tally;
  count: string;
  /** The record card (D-18): its count is a sentence, and its lines are set to be read in a preview. */
  record?: boolean;
  single?: boolean;
  route?: string[] | null;
}) {
  const hasRoute = !!route && route.length > 1;
  const hasMeta = !!pill || meta.some(Boolean);
  const n = span(headline);
  const start = hasRoute ? (n > 60 ? 52 : 62) : n > 190 ? 42 : n > 150 ? 46 : n > 120 ? 50 : n > 95 ? 54 : n > 75 ? 60 : 66;
  // A route card keeps its two sizes; any other steps down rather than cut its headline.
  const room = headlineRoom(format, { meta: hasMeta, story: !!story, byline: !!byline, route: hasRoute, record, single });
  const style = headlineStyle(headline, format, room, hasRoute ? [start] : STEPS.filter((s) => s <= start));
  const right = isUrdu(headline);
  return (
    <Frame path={path} format={format}>
      {hasMeta && <MetaLine pill={pill} parts={meta} />}
      {story && (
        <div style={{ ...recordLine(RECORD.story, right), fontFamily: bodyStack(story) }}>
          {/* An Urdu name is isolated whole: run by run, "کووڈ 19 امدادی پیکیج" printed its chunks left to right. */}
          <span style={{ fontFamily: OG_SANS }}>Story: </span>{isUrdu(story) ? `\u2067${story}\u2069` : isolateUrdu(story)}
        </div>
      )}
      <div style={{ display: "block", marginTop: hasMeta || story ? RECORD.headlineGap : RECORD.headlineTop, fontWeight: 600, ...style, lineClamp: linesIn(room, style) }}>
        {headline}
      </div>
      {byline && <div style={{ ...recordLine(RECORD.byline, right), fontFamily: bodyStack(byline) }}>{isolateUrdu(byline)}</div>}
      {hasRoute && <RouteLine dates={route!} width={innerWidth(format)} />}
      <CoverageBlock counts={t.counts} count={count} record={record} single={single} width={innerWidth(format)} />
    </Frame>
  );
}

/**
 * The quote card: the words as the article printed them under a 6px ink rule,
 * who said it, where and when it was printed, and what the check proved.
 */
export function QuoteCard({ path, quote, speaker, role, meta, translated, reported = false, storyTitle, format = "og" }: {
  format?: CardFormat;
  path: string;
  quote: string;
  speaker: string;
  role?: string | null;
  meta: string[];
  translated: boolean;
  /** Reported words: printed without quotation marks, in the upright voice, on a dashed rule. */
  reported?: boolean;
  storyTitle?: string | null;
}) {
  // Cut to what the quote's script holds, at a word, so the closing mark prints; the clamp is only the backstop.
  const q = fit(quote, Math.round(QUOTE_MAX / (metricsOf(quote)?.w ?? 1)));
  const n = span(q);
  const style = recordStyle(q, FORMATS[format].display * (n > 180 ? 40 : n > 120 ? 46 : 54), 1.26);
  // Indic and Urdu faces have no italic, and a slanted one is synthetic.
  const italic = !reported && !metricsOf(q);
  const provenance = isolateUrdu(meta.filter(Boolean).join(" · ").toUpperCase());
  return (
    <Frame path={path} format={format}>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", borderLeft: `6px ${reported ? "dashed" : "solid"} ${c.ink}`, paddingLeft: 34 }}>
        <div style={{ display: "block", ...style, fontStyle: italic ? "italic" : "normal", lineClamp: linesIn(textRoom(format) - QUOTE_FOOT, style) }}>
          {reported ? q : `“${q}”`}
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 24, fontFamily: bodyStack(speaker + (role ?? "")), ...side(speaker + (role ?? "")) }}>
          <span style={{ fontSize: 27, fontWeight: 600, lineHeight: 1.3 }}>{fit(speaker, 48)}</span>
          {role && <span style={{ fontSize: 22, color: c.inkMuted }}>{fit(role, 56)}</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 8, fontFamily: monoStack(provenance), fontSize: 21, letterSpacing: 0.63, color: c.inkMuted }}>
          <span>{provenance}</span>
          {translated && <Pill label="translation" dashed small />}
          {reported && <Pill label="reported" dashed small />}
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 20, rowGap: 10, marginTop: 30 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0, fontFamily: OG_SANS, fontSize: 21, fontWeight: 600, color: c.ink }}>
          <Check size={22} />
          <span>{quoteCheckLine(translated, reported)}</span>
        </div>
        {storyTitle && !translated && (
          <span style={{ marginLeft: "auto", fontFamily: bodyStack(storyTitle), fontSize: 20, color: c.inkMuted, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", ...side(storyTitle) }}>
            {storyTitle}
          </span>
        )}
      </div>
    </Frame>
  );
}

/** The site card's words: the promise, and what the product is, in one sentence (the landing's subhead). */
export const SITE_HEADLINE = "Follow the story, not the headlines.";
export const SITE_LINE = "One page per story from the outlets Prism monitors, in English and Indian languages: who said what, word for word, and who covered it. Free to read.";
/** og:image:alt for the site card: what it prints, nothing more. */
export const SITE_ALT = `readPrism.news: ${SITE_HEADLINE} ${SITE_LINE}`;

/** Every word a card draws that its route does not pass in, for the font subset (ogFonts). */
export const CARD_TEXT = [
  "readPrism.news", ...Object.values(SLOT), "Verified", "Grouping under review",
  "translation", "reported", quoteCheckLine(true), quoteCheckLine(false), quoteCheckLine(false, true), "…",
].join(" ");

/**
 * The site card, on the ink ground: the promise and one sentence. No coverage
 * bar: a bar is always printed with its count (DESIGN.md), and the brand card
 * is prerendered, so any count on it would be the build's, not today's.
 */
export function SiteCard({ headline, line, format = "og" }: { headline: string; line: string; format?: CardFormat }) {
  return (
    <Frame ink format={format}>
      <div style={{ display: "flex", marginTop: "auto", maxWidth: 760, fontFamily: OG_DISPLAY, fontSize: 92, fontWeight: 600, lineHeight: 1.06, letterSpacing: -2 }}>{headline}</div>
      <div style={{ display: "flex", marginTop: 22, maxWidth: 900, fontFamily: OG_SANS, fontSize: 28, lineHeight: 1.4, color: c.onInkMuted }}>{line}</div>
    </Frame>
  );
}

export type Figure = { n: number; label: string };

/**
 * A page of records that is not one story — a person or organisation, a state,
 * a day: what it is, its name in the record voice, a line in the reading
 * voice, and its counts as figures. No coverage bar: these pages list their
 * newest records, not all of them, and a bar drawn from a sample would
 * undercount the outlets (a bar is always printed with its true count).
 */
export function CollectionCard({ path, meta, title, line, figures, format = "og" }: {
  path: string;
  meta: string[];
  title: string;
  line?: string | null;
  figures: Figure[];
  format?: CardFormat;
}) {
  const name = fit(title, 80);
  const n = span(name);
  const style = recordStyle(name, FORMATS[format].display * (n > 48 ? 64 : n > 28 ? 76 : 88), 1.04, -0.022);
  // A tall card stacks its figures, larger; the link card lays them in a row.
  const tall = format !== "og";
  return (
    <Frame path={path} format={format}>
      <MetaLine parts={meta} />
      <div style={{ display: "flex", marginTop: 22, fontWeight: 600, ...style }}>{name}</div>
      {line && <div style={{ display: "flex", marginTop: 18, fontFamily: bodyStack(line), fontSize: 26, lineHeight: leading(line, 1.35), color: c.inkMuted, ...side(line) }}>{fit(line, 140)}</div>}
      {figures.length > 0 && (
        <div style={{ display: "flex", flexDirection: tall ? "column" : "row", flexWrap: "wrap", columnGap: 48, rowGap: tall ? 28 : 20, marginTop: "auto", paddingTop: 22, borderTop: `1px solid ${c.line}` }}>
          {figures.map((f) => (
            <div key={f.label} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontFamily: OG_DISPLAY, fontSize: tall ? 72 : 56, fontWeight: 600, lineHeight: 1, letterSpacing: -1 }}>{f.n.toLocaleString("en-IN")}</span>
              <span style={{ fontFamily: OG_SANS, fontSize: 21, color: c.inkMuted }}>{f.label}</span>
            </div>
          ))}
        </div>
      )}
    </Frame>
  );
}
