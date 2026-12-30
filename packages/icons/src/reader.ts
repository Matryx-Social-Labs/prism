import type { IconDef, IconNode } from "./icons";

// Reader glyphs share the 24-unit grid and currentColor renderer. Source
// names and notices are in LICENSES.md. Keep original duotone path precision.
const outline = (nodes: IconNode[], strokeWidth = 1.8) => ({ nodes, strokeWidth });
const duotone = (secondary: string, primary: string) => ({
  filled: true,
  strokeWidth: 0,
  nodes: [
    ["path", { d: secondary, opacity: "0.2", transform: "scale(.09375)" }],
    ["path", { d: primary, transform: "scale(.09375)" }],
  ],
} as const);

export const readerIcons = {
  today: outline([
    ["path", { d: "M8 2v3" }],
    ["path", { d: "M16 2v3" }],
    ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "2" }],
    ["path", { d: "M3 9h18" }],
    ["path", { d: "M8 13h.01" }],
    ["path", { d: "M12 13h.01" }],
    ["path", { d: "M16 13h.01" }],
    ["path", { d: "M8 17h.01" }],
    ["path", { d: "M12 17h.01" }],
    ["path", { d: "M16 17h.01" }],
  ]),
  stories: outline([
    ["path", { d: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" }],
    ["path", { d: "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" }],
    ["path", { d: "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" }],
  ]),
  search: outline([
    ["path", { d: "m21 21-4.34-4.34" }],
    ["circle", { cx: "11", cy: "11", r: "8" }],
  ]),
  following: outline([
    ["path", { d: "M10.268 21a2 2 0 0 0 3.464 0" }],
    ["path", { d: "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" }],
  ]),
  you: outline([
    ["circle", { cx: "12", cy: "8", r: "5" }],
    ["path", { d: "M20 21a8 8 0 0 0-16 0" }],
  ]),
  archive: outline([
    ["rect", { width: "20", height: "5", x: "2", y: "3", rx: "1" }],
    ["path", { d: "M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" }],
    ["path", { d: "M10 12h4" }],
  ]),
  report: outline([
    ["path", { d: "M15 18h-5" }],
    ["path", { d: "M18 14h-8" }],
    ["path", { d: "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2" }],
    ["rect", { width: "8", height: "4", x: "10", y: "6", rx: "1" }],
  ]),
  timeline: outline([
    ["path", { d: "M6 4v4m0 7v5m5-15h9m-9 7h7m-7 7h9" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M6 8.75a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 1 0 0-6.5" }],
  ]),
  quote: outline([
    ["path", { d: "M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" }],
    ["path", { d: "M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" }],
  ]),
  citation: duotone(
    "M209.94,113.94l-96,96a48,48,0,0,1-67.88-67.88l96-96a48,48,0,0,1,67.88,67.88Z",
    "M165.66,90.34a8,8,0,0,1,0,11.32l-64,64a8,8,0,0,1-11.32-11.32l64-64A8,8,0,0,1,165.66,90.34ZM215.6,40.4a56,56,0,0,0-79.2,0L106.34,70.45a8,8,0,0,0,11.32,11.32l30.06-30a40,40,0,0,1,56.57,56.56l-30.07,30.06a8,8,0,0,0,11.31,11.32L215.6,119.6a56,56,0,0,0,0-79.2ZM138.34,174.22l-30.06,30.06a40,40,0,1,1-56.56-56.57l30.05-30.05a8,8,0,0,0-11.32-11.32L40.4,136.4a56,56,0,0,0,79.2,79.2l30.06-30.07a8,8,0,0,0-11.32-11.31Z",
  ),
  outlet: duotone(
    "M136,32V216H40V85.35a8,8,0,0,1,3.56-6.66l80-53.33A8,8,0,0,1,136,32Z",
    "M240,208H224V96a16,16,0,0,0-16-16H144V32a16,16,0,0,0-24.88-13.32L39.12,72A16,16,0,0,0,32,85.34V208H16a8,8,0,0,0,0,16H240a8,8,0,0,0,0-16ZM208,96V208H144V96ZM48,85.34,128,32V208H48ZM112,112v16a8,8,0,0,1-16,0V112a8,8,0,1,1,16,0Zm-32,0v16a8,8,0,0,1-16,0V112a8,8,0,1,1,16,0Zm0,56v16a8,8,0,0,1-16,0V168a8,8,0,0,1,16,0Zm32,0v16a8,8,0,0,1-16,0V168a8,8,0,0,1,16,0Z",
  ),
  photographs: duotone(
    "M224,56v82.06l-23.72-23.72a8,8,0,0,0-11.31,0L163.31,140,113.66,90.34a8,8,0,0,0-11.32,0L64,128.69V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z",
    "M216,40H72A16,16,0,0,0,56,56V72H40A16,16,0,0,0,24,88V200a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V184h16a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM72,56H216v62.75l-10.07-10.06a16,16,0,0,0-22.63,0l-20,20-44-44a16,16,0,0,0-22.62,0L72,109.37ZM184,200H40V88H56v80a16,16,0,0,0,16,16H184Zm32-32H72V132l36-36,49.66,49.66a8,8,0,0,0,11.31,0L194.63,120,216,141.38V168ZM160,84a12,12,0,1,1,12,12A12,12,0,0,1,160,84Z",
  ),
  general: outline([
    ["path", { d: "M12 6Q8 3 2.5 4.5v14Q8 17 12 20q4-3 9.5-1.5v-14Q16 3 12 6Zm0 0v14" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M5 8q2.5-.4 4.5.7v2.1Q7 9.7 5 10Z" }],
  ]),
  markets: outline([
    ["path", { d: "M3 16.5 9 10l4 3 8-9m-6 0h6v6" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M5 18h2.8v3H5zM10.6 15.5h2.8V21h-2.8zM16.2 13H19v8h-2.8Z" }],
  ]),
  cybersecurity: outline([
    ["path", { d: "M12 2.5 3.5 6v5c0 4.5 3.5 8 8.5 10.5 5-2.5 8.5-6 8.5-10.5V6Z" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M10 11a2 2 0 1 1 3 1.75V16h-2v-3.25A2 2 0 0 1 10 11Z" }],
  ]),
  compare: outline([
    ["path", { d: "M9 4H4q-1 0-1 1v14q0 1 1 1h5M15 4h5q1 0 1 1v14q0 1-1 1h-5M12 3v18" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M5 8h5v2H5ZM14 14h5v2h-5Z" }],
  ]),
  languages: outline([
    ["path", { d: "M2.5 6h12M8.5 3v3M12 6Q10 14 3 17M5 9q1.5 3 5 5m1.5 7 5-12h.5l4.5 12m-8-4.5h6.5" }],
  ]),
  filters: outline([
    ["path", { d: "M3 7h4m4 0h10M3 17h10m4 0h4" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M6 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0" }],
  ], 2),
  follow: outline([
    ["path", { d: "M5 12h14" }],
    ["path", { d: "M12 5v14" }],
  ]),
  save: outline([
    ["path", { d: "M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" }],
  ]),
  share: outline([
    ["path", { d: "M12 2v13" }],
    ["path", { d: "m16 6-4-4-4 4" }],
    ["path", { d: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" }],
  ]),
  "open-original": outline([
    ["path", { d: "M15 3h6v6" }],
    ["path", { d: "M10 14 21 3" }],
    ["path", { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }],
  ]),
  discuss: outline([
    ["path", { d: "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" }],
  ]),
  more: outline([
    ["circle", { cx: "12", cy: "12", r: "1" }],
    ["circle", { cx: "19", cy: "12", r: "1" }],
    ["circle", { cx: "5", cy: "12", r: "1" }],
  ]),
  listen: outline([
    ["path", { d: "M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" }],
  ]),
  podcast: outline([
    ["path", { d: "M7 16a6 6 0 1 1 10 0M4 19a10 10 0 1 1 16 0" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M9.75 12a2.25 2.25 0 1 1 4.5 0 2.25 2.25 0 1 1-4.5 0M10.5 16h3v6h-3Z" }],
  ]),
  play: outline([
    ["path", { d: "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" }],
  ]),
  pause: outline([
    ["path", { fill: "currentColor", stroke: "none", d: "M5 4h5v16H5zM14 4h5v16h-5Z" }],
  ]),
  next: outline([
    ["path", { d: "M19.5 5v14" }],
    ["path", { fill: "currentColor", stroke: "none", d: "M4 4 16 12 4 20Z" }],
  ]),
  transcript: outline([
    ["rect", { width: "18", height: "14", x: "3", y: "5", rx: "2", ry: "2" }],
    ["path", { d: "M7 15h4m4 0h2M7 11h2m4 0h4" }],
  ]),
} as const satisfies Record<string, Omit<IconDef, "size">>;

export type ReaderIconName = keyof typeof readerIcons;
