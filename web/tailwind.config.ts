import type { Config } from "tailwindcss";
import reader from "@prism/tokens/reader-preset";
import v3 from "@prism/tokens/tailwind-preset";

const config: Config = {
  // Design System v3's classes (bg-ground, p-s-6, text-fs-4 …), named after its custom properties, which exist
  // only under <html data-ds="v3">: nothing is generated until a component uses one.
  // Reader utilities use reader-* keys and resolve only inside [data-reader].
  presets: [v3, reader],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        // .font-display = the record voice (Newsreader + per-script serifs), tokens --font-record
        display: ["var(--font-record)"],
        // .font-mono everywhere = the provenance voice, tokens --font-mono (Geist Mono)
        mono: ["var(--font-mono)"],
        // .font-read = the reading voice (Anek), tokens --font-read
        read: ["var(--font-read)"],
      },
      colors: {
        severity: {
          critical: "#dc2626",
          high: "#ea580c",
          medium: "#d97706",
          low: "#65a30d",
        },
      },
    },
  },
  plugins: [],
};

export default config;
