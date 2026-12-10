import type { StoryDevelopment } from "@/lib/api";
import { reportedAt } from "@/lib/dateline";

/** Calendar days from the first dated development to the last, inclusive; null when nothing is dated. */
export function spanDays(devs: StoryDevelopment[]): number | null {
  const ts = devs.map((d) => Date.parse(reportedAt(d) ?? "")).filter((t) => !Number.isNaN(t));
  if (!ts.length) return null;
  return Math.floor((Math.max(...ts) - Math.min(...ts)) / 86_400_000) + 1;
}
