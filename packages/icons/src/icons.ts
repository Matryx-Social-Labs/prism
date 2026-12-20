// The one icon family (DESIGN.md), as data: a 24 grid in currentColor, round caps
// and joins, tags path/rect/circle only so react-native-svg draws the same nodes.
// Each icon carries its own stroke: navigation 1.8, inline 2, Check 2.5; `filled`
// icons are ink with no stroke. plus and chevron-right are Lucide's (LICENSES.md).

export type IconNode = readonly ["path" | "rect" | "circle", Readonly<Record<string, string>>];
export interface IconDef {
  /** The default size in px. */
  readonly size: number;
  readonly strokeWidth: number;
  /** Filled with currentColor and no stroke (play, pause, skip). */
  readonly filled?: true;
  readonly nodes: readonly IconNode[];
}

const dot = (cx: string, cy: string, r: string): IconNode => ["circle", { cx, cy, r, fill: "currentColor", stroke: "none" }];

export const icons = {
  today: { size: 22, strokeWidth: 1.8, nodes: [["rect", { x: "3", y: "4", width: "18", height: "17", rx: "3" }], ["path", { d: "M3 9h18M8 2v4M16 2v4" }]] },
  stories: { size: 22, strokeWidth: 1.8, nodes: [["path", { d: "M4 19V5M4 12h7M4 5h11M11 12l4-3M15 5l5 3" }], dot("20", "8", "1.5"), dot("15", "9", "1.5")] },
  search: { size: 22, strokeWidth: 1.8, nodes: [["circle", { cx: "11", cy: "11", r: "7" }], ["path", { d: "m20 20-3.5-3.5" }]] },
  watchlist: { size: 22, strokeWidth: 1.8, nodes: [["path", { d: "M4 16l5-5 4 4 7-8" }], ["path", { d: "M15 7h5v5" }]] },
  you: { size: 22, strokeWidth: 1.8, nodes: [["circle", { cx: "12", cy: "8", r: "4" }], ["path", { d: "M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" }]] },
  bell: { size: 18, strokeWidth: 1.8, nodes: [["path", { d: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" }], ["path", { d: "M10 21a2 2 0 0 0 4 0" }]] },
  share: { size: 18, strokeWidth: 1.8, nodes: [["path", { d: "M12 15V4M7 9l5-5 5 5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" }]] },
  check: { size: 13, strokeWidth: 2.5, nodes: [["path", { d: "m5 12 4 4L19 6" }]] },
  plus: { size: 13, strokeWidth: 2, nodes: [["path", { d: "M5 12h14" }], ["path", { d: "M12 5v14" }]] },
  lock: { size: 13, strokeWidth: 2, nodes: [["rect", { x: "5", y: "11", width: "14", height: "10", rx: "2" }], ["path", { d: "M8 11V8a4 4 0 0 1 8 0v3" }]] },
  "arrow-right": { size: 16, strokeWidth: 2, nodes: [["path", { d: "M5 12h14M13 6l6 6-6 6" }]] },
  "arrow-left": { size: 16, strokeWidth: 2, nodes: [["path", { d: "M19 12H5M11 6l-6 6 6 6" }]] },
  sun: { size: 18, strokeWidth: 1.8, nodes: [["circle", { cx: "12", cy: "12", r: "4" }], ["path", { d: "M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" }]] },
  moon: { size: 18, strokeWidth: 1.8, nodes: [["path", { d: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" }]] },
  "arrow-up-right": { size: 14, strokeWidth: 2, nodes: [["path", { d: "M7 17L17 7M9 7h8v8" }]] },
  "arrow-up": { size: 12, strokeWidth: 2, nodes: [["path", { d: "M12 19V5M5 12l7-7 7 7" }]] },
  "arrow-down": { size: 12, strokeWidth: 2, nodes: [["path", { d: "M12 5v14M5 12l7 7 7-7" }]] },
  dash: { size: 12, strokeWidth: 2, nodes: [["path", { d: "M5 12h14" }]] },
  /** A branch leaving the trunk: down, then right. */
  corner: { size: 12, strokeWidth: 2, nodes: [["path", { d: "M6 4v9a3 3 0 0 0 3 3h9M14 12l4 4-4 4" }]] },
  "chevron-down": { size: 12, strokeWidth: 2, nodes: [["path", { d: "M6 9l6 6 6-6" }]] },
  "chevron-right": { size: 12, strokeWidth: 2, nodes: [["path", { d: "m9 18 6-6-6-6" }]] },
  speech: { size: 16, strokeWidth: 2, nodes: [["path", { d: "M4 5h16v11H9l-5 4z" }]] },
  close: { size: 14, strokeWidth: 2, nodes: [["path", { d: "M6 6l12 12M18 6L6 18" }]] },
  play: { size: 16, strokeWidth: 2, filled: true, nodes: [["path", { d: "M7 4.5v15l12-7.5z" }]] },
  pause: { size: 16, strokeWidth: 2, filled: true, nodes: [["path", { d: "M6 4h4v16H6zM14 4h4v16h-4z" }]] },
  "skip-next": { size: 16, strokeWidth: 2, filled: true, nodes: [["path", { d: "M5 5v14l9-7zM16 5h3v14h-3z" }]] },
  // The X mark, drawn in the set's own stroke: the display rules ask for the
  // logo on every post shown off-platform; the design asks for one icon family.
  x: { size: 14, strokeWidth: 2, nodes: [["path", { d: "M4 4l16 16M20 4L4 20" }]] },
  headphones: { size: 16, strokeWidth: 2, nodes: [["path", { d: "M4 14v-2a8 8 0 0 1 16 0v2" }], ["path", { d: "M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z" }]] },
  /** "Where this number comes from": the admin charts' provenance tip. */
  info: { size: 16, strokeWidth: 1.8, nodes: [["circle", { cx: "12", cy: "12", r: "9" }], ["path", { d: "M12 11v5" }], dot("12", "7.8", "1")] },
} as const satisfies Record<string, IconDef>;

export type IconName = keyof typeof icons;

/**
 * Each lens's one shape, filled with currentColor on the 24 grid, keyed by the
 * token names (packages/tokens lens.shape; Reader is "none" and has no mark).
 * The pane outlines of direction D's UI.lensMark (22 grid), moved 1px onto 24.
 */
export const lensShapes = {
  circle: [["circle", { cx: "12", cy: "12", r: "9.5" }]],
  square: [["rect", { x: "4.5", y: "4.5", width: "15", height: "15", rx: "1.5" }]],
  diamond: [["path", { d: "M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z" }]],
  hexagon: [["path", { d: "M7.25 3.77 H16.75 L21.5 12 L16.75 20.23 H7.25 L2.5 12 Z" }]],
  "rect-portrait": [["rect", { x: "7.5", y: "2.5", width: "9", height: "19", rx: "2.75" }]],
  "rect-landscape": [["rect", { x: "2.5", y: "7.5", width: "19", height: "9", rx: "2.75" }]],
} as const satisfies Record<string, readonly IconNode[]>;

/**
 * "Not counted yet, never zero" as an SVG pattern: a ground tile crossed by one
 * rule, turned 45°. Colours are the CSS variables the admin charts read.
 */
export const hatch = {
  size: 8,
  rotate: 45,
  ground: "var(--viz-uncounted)",
  rule: "var(--line-strong)",
  ruleWidth: 1,
} as const;
