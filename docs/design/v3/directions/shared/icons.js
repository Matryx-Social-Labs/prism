// The one set of icon drawings for the three directions: inner SVG markup for a 24×24 viewBox, stroke-based.
// The page sets fill="none" stroke="currentColor", the stroke width and the size.
// Paths copied from web/src/components/icons.tsx: today (TodayIcon), stories (StoriesIcon), search (SearchIcon),
// following (WatchlistIcon, which `Following` opens until T-050), you (YouIcon), back (ArrowLeft), close (Close),
// share (ShareIcon), check (Check), chevron (ChevronDown). Drawn here, because the source has none: menu, filter.
// The source has no filled forms, so there is no ICONS_FILLED.
var root = typeof window !== 'undefined' ? window : globalThis;
root.ICONS = {
  today: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  stories: '<path d="M4 19V5M4 12h7M4 5h11M11 12l4-3M15 5l5 3"/><circle cx="20" cy="8" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.5" fill="currentColor" stroke="none"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  following: '<path d="M4 16l5-5 4 4 7-8"/><path d="M15 7h5v5"/>',
  you: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  share: '<path d="M12 15V4M7 9l5-5 5 5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>'
};
if (typeof module !== 'undefined') module.exports = root.ICONS;
