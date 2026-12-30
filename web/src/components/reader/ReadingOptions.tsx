"use client";

import Link from "next/link";
import Form from "next/form";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { ArrowRight, ReaderIcon } from "@/components/icons";
import { SystemPage } from "@/components/ui";
import { ReaderButton } from "./Actions";

type Props =
  | { kind: 404; reference?: never; onRetry?: never }
  | { kind: "error" | "story"; reference?: string; onRetry: () => void };

export function ReadingOptions({ kind, reference, onRetry }: Props) {
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const missing = kind === 404;
  const story = kind === "story";
  if (/^\/(admin|label)(\/|$)/.test(pathname ?? "")) {
    return <SystemPage kind={missing ? 404 : "error"} reference={reference} onRetry={onRetry} />;
  }
  return (
    <section data-reader="" className="reading-options" aria-labelledby="recovery-title">
      <div>
        <div className="recovery-code">
          <ReaderIcon name={missing ? "search" : story ? "timeline" : "report"} size={24} />
          {missing ? "404" : "500"}
        </div>
        <div role={missing ? "status" : "alert"}>
          <h1 id="recovery-title">{missing ? "Page not found" : story ? "This story could not load." : "This page couldn’t load"}</h1>
          <p>{missing ? "This link doesn’t lead to a page on Prism. Try searching for a headline or a name from the story."
            : story ? "Try again or return to the list of stories." : "Try again or return to Today."}</p>
          {reference && <p className="recovery-reference">Reference · {reference}</p>}
        </div>
        {missing && (
          <Form role="search" aria-label="Search Prism" action="/search" prefetch={false}>
            <ReaderIcon name="search" />
            <input name="q" type="search" aria-label="Search Prism" placeholder="Headline or name" />
            <button type="submit" aria-label="Submit search"><ArrowRight className="reader-forward" /></button>
          </Form>
        )}
        <div className="recovery-actions">
          {onRetry && <ReaderButton label="Try again" pendingLabel="Retrying…" state={pending ? "pending" : "ready"}
            onClick={() => start(onRetry)} />}
          <Link href={story ? "/trending" : "/feed"}>{story ? "All stories" : "Read Today"} <ArrowRight className="reader-forward" /></Link>
          {missing && <Link href="/archive">Browse the archive <ReaderIcon name="archive" /></Link>}
        </div>
      </div>
      <aside aria-label="Reading options">
        <h2>Reading options</h2>
        <Link href={story ? "/feed" : "/trending"}><ReaderIcon name={story ? "today" : "stories"} />
          {story ? "Today" : "Stories"}</Link>
        <Link href={missing ? "/sources" : "/search"}><ReaderIcon name={missing ? "outlet" : "search"} />
          {missing ? "Browse outlets" : "Search Prism"}</Link>
        <Link href="/grievance">Report a problem <ArrowRight className="reader-forward" /></Link>
      </aside>
    </section>
  );
}

// reset alone re-renders the same rejected server payload. Request a fresh
// one in the retry transition, without reloading the surrounding layout.
export function RouteFailure({ kind, reference, onRetry }: Extract<Props, { kind: string }>) {
  const router = useRouter();
  return <ReadingOptions kind={kind} reference={reference} onRetry={() => {
    if (reference) router.refresh();
    onRetry();
  }} />;
}
