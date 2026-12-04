// packages/core is shared with the React Native app: nothing here may reach for
// React, Next, the web's own modules or a browser/Node global. Tests included.
import tsParser from "@typescript-eslint/parser";

const noWeb = "packages/core is shared with the app: no React, Next or web import";
const global = (name, why) => ({ name, message: `${name}: ${why} — pass the value in instead.` });

export default [
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser: tsParser },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["react", "react-dom", "next"].map((name) => ({ name, message: noWeb })),
          patterns: [{ group: ["react/*", "react-dom/*", "next/*", "@/*"], message: noWeb }],
        },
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
    },
  },
];
