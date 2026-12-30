"use client";

import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";
import { useThemeChoice } from "@/components/accounts/ThemeChoice";

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeToggle() {
  const { choice, pick } = useThemeChoice();
  const dark = choice === "system" ? systemPrefersDark() : choice === "dark";

  // Known only after mount: the server cannot see the reader's preference, so the first
  // client render must match it (no hydration mismatch) and the icon settles in an effect.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const effectiveDark = mounted && dark;

  return (
    // The icon shows where a tap takes you (Design System v2 · ThemeToggle): a moon on paper, a sun in the dark.
    <button type="button" onClick={() => pick(dark ? "light" : "dark")} aria-label={effectiveDark ? "Use light theme" : "Use dark theme"} className="icon-btn">
      {effectiveDark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
