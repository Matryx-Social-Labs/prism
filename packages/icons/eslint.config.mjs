// packages/icons is shared with the React Native app: nothing here may reach for
// React, Next, the web's own modules or a browser/Node global. Tests included.
import tsParser from "@typescript-eslint/parser";

const noWeb = "packages/icons is shared with the app: no React, Next or web import";
const webPaths = ["react", "react-dom", "next"].map((name) => ({ name, message: noWeb }));
const webPatterns = [{ group: ["react/*", "react-dom/*", "next/*", "@/*"], message: noWeb }];

export default [
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { parser: tsParser },
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: webPaths, patterns: webPatterns },
      ],
      "no-restricted-globals": ["error", "window", "document", "navigator", "localStorage", "sessionStorage", "location", "history", "fetch", "process"],
      // A server component calling into a "use client" module 500s at request
      // time with every test green, and web's rsc-boundary test stops at the shim.
      "no-restricted-syntax": ["error", { selector: "ExpressionStatement[directive=/^use (client|server)$/]", message: "packages/icons is plain data: no React directive." }],
    },
  },
  {
    // A source file importing vitest pulls @types/node in for the whole
    // typecheck, and process, console and setTimeout compile again.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.ts"],
    rules: { "no-restricted-imports": ["error", { paths: [...webPaths, { name: "vitest", message: "vitest belongs in *.test.ts only" }], patterns: webPatterns }] },
  },
];
