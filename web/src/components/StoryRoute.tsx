"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { noteOpened, useSwipe } from "./reading/TimelinePane";
import { ReaderSheet } from "./story/Sheet";
import type { ReadingLink } from "./StoryTimeline";
import { billingDay, istTime, shortDate } from "@/lib/dateline";
import { headlineLang, textAttrs } from "@/lib/languages";
import { canonicalUuid, isStorySlug } from "@/lib/arc";
import { resolveStory, type ResolvedStory } from "@/lib/storyMembership";
import { arrivedByTraversal, navigationLink, rememberEntry } from "@/lib/nav";
import { ChevronRight, ReaderIcon } from "@/components/icons";

// A record may appear more than once in a tab. Only its departing history
// entry owns the fold and the clicked member's viewport position.
type RecordRow = {
  event: string; story: string; target: string; expanded: boolean;
  top: number; innerTop?: number; openerTop?: number;
};
type RecordStory = ResolvedStory & { returnRow?: RecordRow };
type Verified = Extract<RecordStory, { kind: "verified" }>;
type Member = Verified["members"][number];
const interruptions = ["pointerdown", "keydown", "touchstart", "wheel", "popstate", "pagehide"];

/** One result drives the record's nav, counts, status, links and rows. Match
 * this render's selection even before the previous effect has cleaned up. */
export function useStoryRoute(slug: string | null | undefined, currentId: string) {
  const selection = useMemo(() => {
    const id = canonicalUuid(currentId);
    if (!isStorySlug(slug) || !id) return null;
    return { slug, currentId: id };
  }, [slug, currentId]);
  const [result, setResult] = useState<{ selection: typeof selection; story: RecordStory | null }>();

  useEffect(() => {
    const saved: RecordRow | undefined = history.state?.prismRecordRow;
    let returning = saved && selection && arrivedByTraversal() && saved.event === selection.currentId &&
      Number.isFinite(saved.top) && typeof saved.expanded === "boolean";
    if (saved && !returning) rememberEntry({ prismRecordRow: null });
    if (!selection) return;
    const controller = new AbortController();
    const { signal } = controller;
    // A slow membership check must not take the page back from the reader.
    const cancel = () => { returning = false; };
    const stopWatching = () => {
      for (const type of interruptions) window.removeEventListener(type, cancel);
    };
    if (returning) {
      for (const type of interruptions) window.addEventListener(type, cancel, { passive: true });
    }
    resolveStory(selection.slug, signal, selection.currentId).catch(() => null).then((story) => {
      if (signal.aborted) return;
      stopWatching();
      if (story?.kind === "verified" && (typeof story.label !== "string" || !story.label.trim())) story = null;
      if (returning && saved && arrivedByTraversal() && story?.kind === "verified" &&
          story.id === saved.story && story.members.some((m) => !m.is_current && m.id === saved.target)) {
        setResult({ selection, story: { ...story, returnRow: saved } });
        return;
      }
      if (saved && history.state?.prismRecordRow === saved) rememberEntry({ prismRecordRow: null });
      setResult({ selection, story });
    });
    return () => {
      stopWatching();
      controller.abort();
    };
  }, [selection]);

  if (!selection) return null;
  return result?.selection === selection ? result.story : undefined;
}

function MemberTitle({ member }: { member: Member }) {
  return <span className="route-title" {...textAttrs(headlineLang(member.title))}>{member.title}</span>;
}

export function storyPosition(story: Verified) {
  const index = story.members.findIndex(member => member.is_current);
  return { index, label: `${index + 1} of ${story.members.length}` };
}

type ReadingOptions = { carry?: ReadingLink; options?: { slug: string; short: string }[] };

function CarryNotice({ carry, options, id }: ReadingOptions & { id: string }) {
  const choices = options?.filter(option => option.slug !== "reader");
  if (!carry && !choices?.length) return null;
  const message = (name: string) => `${name} when available · May use a reading`;
  return (
    <div className="route-notice" dir="ltr">
      {/* Size the shared slot from offered names only, including at enlarged text. */}
      {choices?.map(option => <span key={option.slug} aria-hidden data-size={message(option.short)} />)}
      {carry && <p className="route-carry" id={id}>{message(carry.label)}</p>}
    </div>
  );
}

function MemberLink({ member, carry, children, className, notice }: {
  member: Member; carry?: ReadingLink; notice: string; children: React.ReactNode; className?: string;
}) {
  return (
    <Link className={className} prefetch={false} href={`/story/${member.id}`}
      aria-describedby={carry ? notice : undefined} onNavigate={carry && (() => carry.navigate(member.id))}>
      {children}
    </Link>
  );
}

function AllRecords({ story, position, carry, options, opener, close, target }: ReadingOptions & {
  story: Verified; position: string;
  opener: React.RefObject<HTMLButtonElement | null>; close: () => void; target?: string;
}) {
  // One bounded page per IST day. Keeping the pages mounted preserves each
  // scroll position, including when a second swipe interrupts a transition.
  const days = useMemo(() => {
    const groups = new Map<string, { member: Member; time: string }[]>();
    for (const member of story.members) {
      const key = billingDay(member.first_published_at!, { tag: false });
      const rows = groups.get(key);
      const row = { member, time: istTime(member.first_published_at!) };
      if (rows) rows.push(row);
      else groups.set(key, [row]);
    }
    return Array.from(groups, ([date, rows]) => ({ date, rows }));
  }, [story.members]);
  const current = days.findIndex(day => day.rows.some(row => row.member.is_current));
  const [index, setIndex] = useState(() => {
    const saved = days.findIndex(day => day.rows.some(row => row.member.id === target));
    return saved < 0 ? current : saved;
  });
  const strip = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const train = useRef<HTMLDivElement>(null);
  const count = days[index].rows.length;
  function choose(next: number, keyboard = false) {
    if (!days[next]) return;
    if (train.current) train.current.style.transitionDuration = keyboard ? "0s" : "";
    setIndex(next);
    if (keyboard || strip.current?.contains(document.activeElement) || train.current?.contains(document.activeElement)) {
      (strip.current!.children[next] as HTMLButtonElement).focus({ preventScroll: true });
    }
  }
  const swipe = useSwipe(step => choose(index + (train.current?.matches(":dir(rtl)") ? -step : step)));
  useLayoutEffect(() => {
    const bar = strip.current!;
    const tab = bar.children[index].getBoundingClientRect();
    const box = bar.getBoundingClientRect();
    bar.scrollLeft += tab.left - box.left - (box.width - tab.width) / 2;
  }, [index]);

  function locate(smooth = false) {
    const row = active.current!;
    const page = row.parentElement!;
    const top = row.offsetTop - Math.max(0, page.clientHeight - row.offsetHeight) * .4;
    if (smooth && !page.closest(".p-reduce") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      page.scrollTo({ top, behavior: "smooth" });
    } else {
      page.scrollTop = top;
    }
    row.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (!target) locate();
  }, [target]);

  return (
    <ReaderSheet title={story.label} onClose={close} returnTo={opener}>
      <div className="route-bar">
        <CarryNotice carry={carry} options={options} id="route-all-notice" />
        <div className="route-dates" role="group" aria-label="Reporting date" ref={strip} onKeyDown={e => {
          const focused = Array.from(e.currentTarget.children).indexOf(e.target as Element);
          const step = e.currentTarget.matches(":dir(rtl)") ? -1 : 1;
          const next = { ArrowLeft: focused - step, ArrowRight: focused + step, Home: 0, End: days.length - 1 }[e.key];
          if (next === undefined) return;
          e.preventDefault();
          choose(next, true);
        }}>
          {days.map(({ date, rows }, i) => (
            <button key={date} className="route-day" dir="ltr" aria-pressed={i === index} onClick={event => choose(i, !event.detail)}
              aria-label={date + (i === current ? ", current record date" : "")}>
              {shortDate(rows[0].member.first_published_at!)}{i === current && <i />}
            </button>
          ))}
        </div>
        <small role="status" dir="ltr">{count} {count === 1 ? "record" : "records"} · IST</small>
      </div>
      <div className="route-window" {...swipe}>
        <div className="route-train" ref={train} style={{ "--day": index } as React.CSSProperties}>
          {days.map(({ date, rows }, i) => (
            <div key={date} className="route-page" inert={i !== index} aria-hidden={i !== index} aria-label={date} role="group">
              {rows.map(({ member, time }) => {
                const at = member.first_published_at!;
                const content = <>
                  <time dir="ltr" dateTime={at}>{time}</time><i />
                  <span>{member.is_current && <strong dir="ltr">Reading now · {position}</strong>}<MemberTitle member={member} /></span>
                </>;
                return member.is_current
                  ? <button key={member.id} aria-current="step" ref={active} onClick={close}>{content}</button>
                  : <MemberLink key={member.id} member={member} carry={carry} notice="route-all-notice">{content}</MemberLink>;
              })}
            </div>
          ))}
        </div>
      </div>
      <button className="route-locate" dir="ltr" onClick={e => {
        if (current === index) {
          locate(e.detail > 0);
          return;
        }
        choose(current, !e.detail);
        requestAnimationFrame(() => {
          if (active.current?.closest("[inert]") === null) locate();
        });
      }}>
        <ReaderIcon name="timeline" size={17} />Current record · {position}
      </button>
    </ReaderSheet>
  );
}

export function StoryRoute({ story, ...reading }: { story: RecordStory } & ReadingOptions) {
  if (story.kind !== "verified" || !story.selected) return null;
  return <RecordTimeline key={story.selected.id} story={story} {...reading} />;
}

function RecordTimeline({ story, carry, options }: { story: Verified } & ReadingOptions) {
  const { members, returnRow } = story;
  const { index: current, label: position } = storyPosition(story);
  const preview = members.slice(Math.max(0, current - 1), current + 2);
  const [sheet, setSheet] = useState<"restore" | "open" | null>(() =>
    returnRow && (returnRow.expanded || !preview.some(row => row.id === returnRow.target)) ? "restore" : null);
  const timeline = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    noteOpened(story.id, members[current].id);
    function capture(event: MouseEvent) {
      const link = navigationLink(event);
      if (!link) return;
      const target = timeline.current?.contains(link) &&
        members.find(m => !m.is_current && link.pathname === `/story/${m.id}`);
      if (!target) {
        if (history.state?.prismRecordRow) rememberEntry({ prismRecordRow: null });
        return;
      }
      const pane = link.closest(".route-page");
      const top = link.getBoundingClientRect().top;
      const row: RecordRow = {
        event: members[current].id, story: story.id, target: target.id, expanded: !!pane, top,
        innerTop: pane ? top - pane.getBoundingClientRect().top : undefined,
        openerTop: opener.current?.getBoundingClientRect().top,
      };
      rememberEntry({ prismRecordRow: row });
    }
    document.addEventListener("click", capture, true);
    return () => document.removeEventListener("click", capture, true);
  }, [story.id, members, current]);

  useLayoutEffect(() => {
    if (!returnRow) return;
    const root = timeline.current!;
    const row = (root.querySelector("dialog") ?? root).querySelector<HTMLAnchorElement>(`a[href="/story/${returnRow.target}"]`);
    if (!row) return;
    // Safari may finish native scrolling after the verified route mounts.
    // The modal's row and the opener behind it have independent anchors.
    const pane = row.closest<HTMLElement>(".route-page");
    const restore = () => {
      if (pane) {
        // Preserve signed offsets even when only part of the link was visible.
        // Clamp a formerly inline link or one now entirely outside the pane.
        const bounds = pane.getBoundingClientRect();
        const link = row.getBoundingClientRect();
        const offset = returnRow.innerTop ?? returnRow.top - bounds.top;
        const intersects = offset < bounds.height && offset + link.height > 0;
        const visible = returnRow.innerTop != null && intersects
          ? offset
          : Math.max(0, Math.min(offset, bounds.height - link.height));
        const shift = link.top - bounds.top - visible;
        if (shift) pane.scrollTop += shift;
      }
      const delta = pane && returnRow.openerTop != null
        ? opener.current!.getBoundingClientRect().top - returnRow.openerTop
        : row.getBoundingClientRect().top - returnRow.top;
      if (Math.abs(delta) > 1) window.scrollTo(0, window.scrollY + delta);
    };
    row.dataset.restoredRow = "";
    // Put the link in view before focusing. WebKit can still align a partially
    // visible link to the edge during paint, without a resize. Check once
    // across that paint boundary, keeping the pending frame cancellable.
    restore();
    row.focus({ preventScroll: true });
    let frame = requestAnimationFrame(() => {
      restore();
      if (pane) frame = requestAnimationFrame(restore);
    });
    const observer = new ResizeObserver(restore);
    observer.observe(document.body);
    const stop = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      clearTimeout(timer);
      for (const type of interruptions) window.removeEventListener(type, stop);
    };
    const timer = setTimeout(stop, 3000);
    for (const type of interruptions) window.addEventListener(type, stop, { passive: true });
    return () => {
      stop();
      delete row.dataset.restoredRow;
    };
  }, [returnRow]);

  return (
    <section id="route" ref={timeline} aria-labelledby="route-title">
      <div className="route-head"><h2 id="route-title">Story timeline</h2><span dir="ltr">{position}</span></div>
      <p className="route-label" dir="auto">{story.label}</p>
      <CarryNotice carry={carry} options={options} id="route-notice" />
      <ol>
        {preview.map(member => {
          const at = member.first_published_at!;
          const content = <>
            <span>
              <span className="route-meta">
                <strong>{member.is_current ? "Reading now" : member === members[current - 1] ? "Earlier" : "Later"}</strong>
                <time dir="ltr" dateTime={at}>{shortDate(at)} · {istTime(at)}<span className="sr-only"> IST</span></time>
              </span>
              <MemberTitle member={member} />
            </span>
            {!member.is_current && <ChevronRight size={16} />}
          </>;
          return (
            <li key={member.id} aria-current={member.is_current ? "step" : undefined}>
              {member.is_current ? <div className="route-item">{content}</div>
                : <MemberLink className="route-item" member={member} carry={carry} notice="route-notice">{content}</MemberLink>}
            </li>
          );
        })}
      </ol>
      <button className="route-all" ref={opener} onClick={() => setSheet("open")}>
        <ReaderIcon name="timeline" size={17} />View all {members.length} records<ChevronRight size={16} />
      </button>
      {sheet && <AllRecords story={story} options={options} position={position} carry={carry} opener={opener}
        target={sheet === "restore" ? returnRow?.target : undefined} close={() => setSheet(null)} />}
    </section>
  );
}
