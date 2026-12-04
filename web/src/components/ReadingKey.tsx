import { ORIGINS, ORIGIN_LABEL } from "@/lib/coverage";

/**
 * The one-line key to what a first-time reader meets on a row and on a record:
 * the outlet marks, the coverage bar and the language codes. The swatches use
 * the bar's own classes, so the key cannot drift from it; it prints no count.
 */
export function ReadingKey({ className = "" }: { className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] ${className}`} style={{ color: "var(--ink-2)" }}>
      <strong className="p-eyebrow">How to read this</strong>
      <span>Each small mark is an outlet that reported it.</span>
      <span>The bar counts the outlets by kind:</span>
      {ORIGINS.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <i aria-hidden="true" className={`cov-${k} inline-block h-2.5 w-2.5 rounded-[2px]`} />
          {ORIGIN_LABEL[k]}
        </span>
      ))}
      <span>Two-letter codes are the language of a report.</span>
    </p>
  );
}
