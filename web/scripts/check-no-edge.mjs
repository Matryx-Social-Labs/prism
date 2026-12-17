// Fails when `next build` wrote anything for the Edge runtime (T-055-b).
// Vercel deploys the web as a service (vercel.json) and refuses Edge output
// from one: `vercel build` passes, the deploy step fails, and a release ships
// the API and the worker with the web left on the old version. A middleware
// (there is none since T-055-e) is Edge unless its config says
// `runtime: "nodejs"`; a route is Edge when it exports `runtime = "edge"`.
//
// Reads what `next build` wrote: .next/server/middleware-manifest.json lists
// Edge middleware and Edge route functions, and nothing else.

import { readFileSync } from "node:fs";

// No defaults: a manifest without these keys throws, so a changed shape cannot pass unread.
const { middleware, functions } = JSON.parse(readFileSync(".next/server/middleware-manifest.json", "utf8"));
const edge = [...Object.keys(middleware).map((k) => `middleware ${k}`), ...Object.keys(functions).map((k) => `route ${k}`)];
for (const what of edge) console.error(`check-no-edge: ${what} is built for the Edge runtime; a Vercel service refuses it`);
if (edge.length) process.exit(1);
console.log("check-no-edge: nothing is built for the Edge runtime.");
