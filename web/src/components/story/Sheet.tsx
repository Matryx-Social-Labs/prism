"use client";

import { useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Close } from "@/components/icons";

/**
 * A sheet over the record (Design System v2 · Sheet): from the bottom on the
 * phone, with a grab bar; on a desk a 420px drawer from the right ("drawer")
 * or a centred dialog ("dialog"). The scrim, Escape (the owner's) and the
 * close button all close it; the reader keeps their place underneath.
 */
export function Sheet({
  variant,
  label,
  labelledBy,
  title,
  onClose,
  closeRef,
  children,
  footer,
  modal = true,
}: {
  variant: "drawer" | "dialog";
  /** The dialog's name when there is no visible title to point at. */
  label?: string;
  labelledBy?: string;
  /** The sheet's own head, beside the close button. */
  title?: React.ReactNode;
  onClose?: () => void;
  closeRef?: React.Ref<HTMLButtonElement>;
  children: React.ReactNode;
  footer?: React.ReactNode;
  modal?: boolean;
}) {
  const place =
    variant === "drawer"
      ? "ask-sheet max-h-[88vh] lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[420px] lg:rounded-none"
      : "upgrade-sheet max-h-[88vh] lg:inset-auto lg:left-1/2 lg:top-1/2 lg:w-[440px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[var(--r-xl)]";
  return (
    <>
      <div className="p-scrim" onClick={onClose} aria-hidden="true" />
      <section
        role="dialog"
        aria-modal={modal}
        aria-label={label}
        aria-labelledby={labelledBy}
        className={`p-sheet fixed inset-x-0 bottom-0 rounded-t-[var(--r-xl)] ${place}`}
      >
        <div className="p-sheet__grab lg:hidden" aria-hidden />
        {(title || onClose) && (
          <div className="flex items-center gap-2 pb-1.5 pl-5 pr-3 pt-2.5">
            <div className="min-w-0 flex-1">{title}</div>
            {onClose && (
              <button ref={closeRef} type="button" className="p-iconbtn" aria-label="Close" onClick={onClose}>
                <Close size={16} />
              </button>
            )}
          </div>
        )}
        {children}
        {footer && <div className="border-t px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3" style={{ borderColor: "var(--line)" }}>{footer}</div>}
      </section>
    </>
  );
}

type FocusTarget = RefObject<HTMLElement | null>;

/** Mount while open. Keep the dialog in the reader subtree for theme and direction.
 * showModal makes the background inert. Close before unmount so the UA can restore focus.
 */
export function ReaderSheet({ title, onClose, children, footer, initialFocus, returnTo, fallback, expandable }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  initialFocus?: FocusTarget;
  returnTo?: FocusTarget;
  fallback?: FocusTarget;
  expandable?: boolean;
}) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const resizeStart = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const backdrop = useRef(false);
  useLayoutEffect(() => {
    const node = dialog.current!;
    // A disclosure may hide its initiating action as soon as the dialog opens.
    const opener = document.activeElement;
    const stableId = opener?.getAttribute("data-reader-return");
    const origin = returnTo?.current ?? (stableId ? document.getElementById(stableId) : null) ?? opener;
    const alternate = fallback?.current;
    node.showModal();
    initialFocus?.current?.focus();
    return () => {
      node.close();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
      if (document.activeElement !== origin || origin === document.body) alternate?.focus({ preventScroll: true });
    };
  }, [initialFocus, returnTo, fallback]);

  return (
    <dialog className="reader-sheet" data-resizable={expandable || undefined} data-expanded={expanded || undefined} aria-labelledby={id} ref={dialog}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onPointerDown={(event) => { backdrop.current = event.target === event.currentTarget; }}
      onClick={(event) => { if (backdrop.current && event.target === event.currentTarget) onClose(); }}
      onKeyDown={(event) => {
        // Keep Tab in the dialog even in browsers that include browser chrome.
        if (event.key !== "Tab" || event.defaultPrevented) return;
        const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          "button, input, select, textarea, summary, a[href], [tabindex], [contenteditable=true]",
        )).filter((el) => el.tabIndex >= 0 && !el.matches(":disabled") && el.getClientRects().length &&
          getComputedStyle(el).visibility !== "hidden" && !el.closest("[inert]"));
        const first = stops[0], last = stops.at(-1);
        if (event.target === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}>
      <div className="reader-sheet-body">
        <header>
          <h2 id={id}>{title}</h2>
          {expandable && <button type="button" className="reader-action evidence-resize" aria-label={expanded ? "Reduce sheet" : "Expand sheet"} aria-pressed={expanded}
            onPointerDown={e => {
              if (e.button !== 0 || !e.isPrimary) return;
              dragged.current = false;
              resizeStart.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerCancel={() => { resizeStart.current = null; }}
            onPointerUp={e => {
              const start = resizeStart.current;
              resizeStart.current = null;
              if (!start) return;
              const travel = window.matchMedia("(min-width: 820px)").matches ? start.x - e.clientX : start.y - e.clientY;
              dragged.current = Math.abs(travel) >= 24;
              if (dragged.current) setExpanded(travel > 0);
            }}
            onClick={e => {
              if (!dragged.current || e.detail === 0) setExpanded(!expanded);
              dragged.current = false;
            }}>{expanded ? "Reduce" : "Expand"}</button>}
          <button type="button" aria-label="Close" className="reader-icon-button" onClick={onClose}><Close size={20} /></button>
        </header>
        {children}
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  );
}
