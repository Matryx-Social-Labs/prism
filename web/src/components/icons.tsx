// The currentColor renderer for legacy and reader drawings.
// Text glyphs (↗ ▲ ▼ ↳ ▾) render in whatever face the fallback stack finds and
// read as costume; these read as the same ink at every size. The paths live in
// @prism/icons, so the app draws the same set; each export here keeps its name.
import { icons, type IconDef, type IconName } from "@prism/icons/icons";
import { readerIcons, type ReaderIconName } from "@prism/icons/reader";
import { readerTokens } from "@prism/tokens/reader";

type P = { size?: number; className?: string };

function Glyph({ drawing, size, className }: P & { drawing: Omit<IconDef, "size"> }) {
  const { strokeWidth, nodes, filled } = drawing;
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke={filled ? "none" : "currentColor"}
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}
    >
      {nodes.map(([Tag, attrs], i) => <Tag key={i} {...attrs} />)}
    </svg>
  );
}

/** Decorative. The action or adjacent text supplies the accessible name. */
export function ReaderIcon({ name, size = readerTokens.component.control.icon, className }: P & { name: ReaderIconName }) {
  return <Glyph drawing={readerIcons[name]} size={size} className={className} />;
}

const icon = (name: IconName) => {
  const Icon = ({ size = icons[name].size, className }: P) => (
    <Glyph drawing={icons[name]} size={size} className={className} />
  );
  return Icon;
};

export const TodayIcon = icon("today");
export const StoriesIcon = icon("stories");
export const SearchIcon = icon("search");
export const WatchlistIcon = icon("watchlist");
export const YouIcon = icon("you");
export const BellIcon = icon("bell");
export const ShareIcon = icon("share");
export const Check = icon("check");
export const Plus = icon("plus");
export const Lock = icon("lock");
export const ArrowRight = icon("arrow-right");
export const ArrowLeft = icon("arrow-left");
// The arrow after/before a link label: preflight makes svg a block, so it sits inline; in a right-to-left run (:dir follows the nearest dir, auto included) it faces the reading direction.
const INLINE_ARROW = "inline shrink-0 align-middle [&:dir(rtl)]:-scale-x-100";
export const ForwardArrow = () => <ArrowRight size={14} className={INLINE_ARROW} />;
export const BackArrow = () => <ArrowLeft size={14} className={INLINE_ARROW} />;
export const SunIcon = icon("sun");
export const MoonIcon = icon("moon");
export const ArrowUpRight = icon("arrow-up-right");
export const ArrowUp = icon("arrow-up");
export const ArrowDown = icon("arrow-down");
export const Dash = icon("dash");
/** A branch leaving the trunk: down, then right. */
export const Corner = icon("corner");
export const ChevronDown = icon("chevron-down");
export const ChevronRight = icon("chevron-right");
export const Speech = icon("speech");
export const Close = icon("close");
export const Play = icon("play");
export const Pause = icon("pause");
export const SkipNext = icon("skip-next");
/** The X mark, drawn in the set's own stroke (the display rules ask for the logo on every post shown off-platform). */
export const XIcon = icon("x");
export const Headphones = icon("headphones");
/** "Where this number comes from": the admin charts' provenance tip. */
export const InfoIcon = icon("info");
