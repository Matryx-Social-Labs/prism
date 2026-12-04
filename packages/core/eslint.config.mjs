// packages/core is shared with the React Native app: nothing here may reach for
// React, Next, the web's own modules or a browser/Node global. Tests included.
import tsParser from "@typescript-eslint/parser";

const noWeb = "packages/core is shared with the app: no React, Next or web import";
const webPaths = ["react", "react-dom", "next"].map((name) => ({ name, message: noWeb }));
const webPatterns = [{ group: ["react/*", "react-dom/*", "next/*", "@/*"], message: noWeb }];
const global = (name, why) => ({ name, message: `${name}: ${why} — pass the value in instead.` });

export default [
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser: tsParser },
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: webPaths, patterns: webPatterns },
      ],
      "no-restricted-globals": [
        "error",
        global("window", "browser only"),
        global("document", "browser only"),
        global("navigator", "browser only"),
        global("localStorage", "browser only"),
        global("sessionStorage", "browser only"),
        global("location", "browser only"),
        global("history", "browser only"),
        global("fetch", "I/O belongs to the app, not the rules"),
        global("process", "Node only"),
      ],
      // A server component calling into a "use client" module 500s at request
      // time with every test green, and web's rsc-boundary test stops at the shim.
      "no-restricted-syntax": ["error", { selector: "ExpressionStatement[directive=/^use (client|server)$/]", message: "packages/core is plain rules: no React directive." }],
    },
  },
  {
    // A source file importing vitest pulls @types/node in for the whole
    // typecheck, and process, console and setTimeout compile again.
    files: ["src/**/*.ts"],
    ignores: ["src/**/*.test.ts"],
    rules: { "no-restricted-imports": ["error", { paths: [...webPaths, { name: "vitest", message: "vitest belongs in *.test.ts only" }], patterns: webPatterns }] },
  },
];
