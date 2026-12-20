// A ratchet on design values written by hand in reader code (T-040). The counts below may only fall: a change
// that adds a raw px length, a hex colour, an arbitrary Tailwind spacing value or an inline colour style fails CI.
// Design System v3 values come from @prism/tokens (its classes and custom properties), never a literal.
//   node scripts/check-token-ratchet.mjs           exit 1 when a count rose
//   node scripts/check-token-ratchet.mjs --write   record lower counts after a clean-up (never to raise one)
// Reader code: src/**/*.{ts,tsx} except tests, the founders' /admin and the labellers' /label. The patterns are
// deliberately plain (they count strings, not meaning), so a count is comparable from one commit to the next.

import { readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const BASELINE = "scripts/token-ratchet.json";
const SKIP = /(\.test\.tsx?$|^src\/app\/(admin|label)\/|^src\/components\/(admin|label)\/)/;
const SPACING = "p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|right|bottom|left|start|end";
export const PATTERNS = {
  "raw px": /\b\d+(?:\.\d+)?px\b/g,
  "hex colour": /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![-\w])/g,
  "arbitrary spacing": new RegExp(`(?<![\\w-])-?(?:${SPACING})-\\[[^\\]\\s]+\\]`, "g"),
  "inline colour style": /\b(?:color|background|backgroundColor|borderColor|border(?:Top|Right|Bottom|Left|Inline|Block)(?:Start|End)?Color|outlineColor|fill|stroke|textDecorationColor)\s*:\s*["'`]/g,
};

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx?$/.test(p) && !SKIP.test(p) ? [p] : [];
  });
}

export function count(sources) {
  return Object.fromEntries(Object.entries(PATTERNS).map(([k, re]) => [k, sources.reduce((n, s) => n + (s.match(re)?.length ?? 0), 0)]));
}

// The patterns check themselves on every run, so a regex that rots fails here instead of counting nothing.
const SAMPLE = ['p-[13px] mt-[2px] -mx-[4px] px-4 w-[300px]', 'color: "#fff", background: `x`, fill: "#00ff00aa" #main-content #abc-def', "padding: 12px 0.5px 2pxx"];
const EXPECT = { "raw px": 6, "hex colour": 2, "arbitrary spacing": 3, "inline colour style": 3 };

// A hand-built file:// URL never matches a path with spaces or a symlink, and the check would pass having run nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const got = count(SAMPLE);
  if (JSON.stringify(got) !== JSON.stringify(EXPECT)) {
    console.error("check-token-ratchet: the patterns no longer count the sample as expected", got);
    process.exit(2);
  }
  const now = count(files("src").map((f) => readFileSync(f, "utf8")));
  const was = JSON.parse(readFileSync(BASELINE, "utf8"));
  const rose = Object.keys(now).filter((k) => now[k] > (was[k] ?? 0));
  for (const k of rose) console.error(`check-token-ratchet: ${k} rose ${was[k]} → ${now[k]} — use a token from @prism/tokens instead`);
  if (process.argv.includes("--write")) {
    if (rose.length) process.exit(1);
    writeFileSync(BASELINE, JSON.stringify(now, null, 2) + "\n");
    console.log("check-token-ratchet: recorded", now);
  } else {
    if (rose.length) process.exit(1);
    const fell = Object.keys(now).filter((k) => now[k] < was[k]);
    console.log(`check-token-ratchet: ${Object.entries(now).map(([k, n]) => `${k} ${n}`).join(" · ")}` +
      (fell.length ? ` (lower than recorded: run with --write to lock it in)` : ""));
  }
}
