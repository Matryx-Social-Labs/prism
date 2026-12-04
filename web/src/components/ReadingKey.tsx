import { ChevronDown } from "@/components/icons";
import { ORIGINS, ORIGIN_LABEL } from "@/lib/coverage";

/**
 * The key to what a first-time reader meets on a row and on a record: the
 * outlet marks, the coverage bar and, where a surface prints them, the language
 * codes. One line until it is opened (the disclosure StoryRoute uses), so it
 * costs the page a line, not a paragraph. The swatches use the bar's own
 * classes, so the key cannot drift from it; it prints no count.
 */
export function ReadingKey({ codes = false, className = "" }: { codes?: boolean; className?: string }) {
  return (
    <details className={`group ${className}`}>
      <summary className="p-eyebrow flex min-h-[44px] cursor-pointer list-none items-center gap-2">
        <ChevronDown className="transition-transform group-open:rotate-180" />
        How to read this
      </summary>
      {/* data-nosnippet: the same words sit on every record; they are not what the page is about. */}
      <div data-nosnippet className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-3 text-[12.5px]" style={{ color: "var(--ink-2)" }}>
        <span>Each round mark is an outlet that reported the story.</span>
        <span>The bar counts the outlets by kind:</span>
        {ORIGINS.map((k, i) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <i aria-hidden="true" className={`cov-${k} inline-block h-2.5 w-2.5 rounded-[2px]`} />
            {ORIGIN_LABEL[k]}
            {i < ORIGINS.length - 1 ? "," : "."}
          </span>
        ))}
        {codes && <span>The two-letter codes are the languages it was reported in.</span>}
      </div>
    </details>
  );
}
