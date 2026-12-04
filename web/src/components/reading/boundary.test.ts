import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * A server component may RENDER what a "use client" module exports, never call
 * it: Next throws "Attempted to call x() from the server" at request time, which
 * neither the build nor a jsdom render catches (the landing was down two days
 * for it, 2026-09-18; the story page for one local build, T-007). So: a module
 * here without "use client" imports only components (Capitalised names) and
 * types from one that has it.
 */
const here = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(here).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."));
const source = (f: string) => readFileSync(join(here, f), "utf8");
const isClient = (f: string) => /^\s*["']use client["']/.test(source(f));

describe("reading/: the server/client boundary", () => {
  it("a server module imports only components and types from a client module", () => {
    const clients = new Set(files.filter(isClient).map((f) => f.replace(/\.tsx?$/, "")));
    expect(clients.size).toBeGreaterThan(0);
    const called: string[] = [];
    for (const f of files.filter((x) => !isClient(x))) {
      for (const [, names, from] of source(f).matchAll(/import\s*\{([^}]*)\}\s*from\s*"\.\/([^"]+)"/g)) {
        if (!clients.has(from)) continue;
        for (const name of names.split(",").map((n) => n.trim()).filter(Boolean)) {
          if (!name.startsWith("type ") && !/^[A-Z]/.test(name)) called.push(`${f}: ${name} from ./${from}`);
        }
      }
    }
    expect(called).toEqual([]);
  });
});
