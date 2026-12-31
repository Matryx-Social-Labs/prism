"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { OutletIcon } from "@/components/Coverage";
import { PhotoImg } from "@/components/PhotoImg";
import { ArrowLeft, ArrowRight, ArrowUpRight, ReaderIcon } from "@/components/icons";
import { ReaderSheet } from "@/components/story/Sheet";
import { fallbackCode } from "@/lib/sources";
import { langName, textAttrs } from "@/lib/languages";
import type { SourceRef } from "@/lib/api";
import { creditedFrames, framesFromSources, type DeckPhoto } from "@/lib/photos";

export function PhotoDeck({ sources, frames, hero = false }: { sources?: SourceRef[]; frames?: DeckPhoto[]; hero?: boolean }) {
  const photos = creditedFrames(frames ?? framesFromSources(sources ?? []));
  return photos.length ? <Gallery photos={photos} hero={hero} /> : null;
}

/** Only the explicit viewer shares a selection with this frame. The record
 * and story owners key the deck by id, so it never travels between pages. */
function Gallery({ photos, hero }: { photos: DeckPhoto[]; hero: boolean }) {
  const [selection, select] = useState({ index: 0, direction: 0 });
  const [open, setOpen] = useState<"view" | "return" | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const viewerId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const heroReturn = useRef<HTMLElement>(null);
  const missedPhoto = useRef(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const frame = frameRef.current ?? opener.current;
    const dialog = viewer.current?.closest("dialog");
    const returning = open === "return";
    if (!frame || !dialog?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (returning) setOpen(null);
      return;
    }
    // Clip the whole dialog, never transfer or resize the publisher image.
    const from = frame.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    const animation = dialog.animate([
      { clipPath: `inset(${from.top - to.top}px ${to.right - from.right}px ${to.bottom - from.bottom}px ${from.left - to.left}px)` },
      { clipPath: "inset(0)" },
    ], { duration: returning ? 220 : 320, direction: returning ? "reverse" : "normal", easing: "cubic-bezier(.2,.8,.2,1)" });
    if (returning) animation.onfinish = animation.oncancel = () => setOpen(null);
    return () => {
      animation.onfinish = animation.oncancel = null;
      animation.cancel();
    };
  }, [open]);
  const n = photos.length;
  const i = Math.min(selection.index, n - 1);

  function show(index: number) {
    const next = (index + n) % n;
    if (next !== i) select({ index: next, direction: Math.sign(index - i) });
  }

  const current = photos[i];
  const shared = { photos, i, show, direction: selection.direction, failedSrc, setFailedSrc };
  return (
    <div data-reader="" className={hero ? "record-art" : "min-w-0"}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        const next = i + (event.key === "ArrowRight" ? 1 : -1);
        show(next);
        const target = event.target as HTMLElement;
        // The chosen neighbour leaves the panel list on selection.
        if (target.closest(".photo-panel, .record-photo-frame")) opener.current?.focus({ preventScroll: true });
        const strip = open && target.closest(".photo-open")
          ? target.closest("figure")?.querySelector(".photo-strip")
          : target.closest(".photo-strip");
        (strip?.children[(next + n) % n] as HTMLElement | undefined)?.focus({ preventScroll: true });
      }}>
      {hero ? (
        <figure tabIndex={-1} aria-label="Photographs from the reports">
          <div className="record-photo-frame" ref={frameRef}>
            {failedSrc === current.image_url ? (
              <button type="button" aria-label="Retry photo" onClick={() => {
                opener.current?.focus({ preventScroll: true });
                setFailedSrc(null);
              }}>
                <span role="status">Photo unavailable</span> Retry photo
              </button>
            ) : (
              <>
                {/* Keep WebKit from pinning a failed speculative preload. */}
                <label htmlFor={viewerId}
                  onPointerDown={(event) => {
                    // Chromium can snap a nearby touch to the photo on click.
                    missedPhoto.current = event.pointerType === "touch" &&
                      !event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY));
                  }}
                  onClick={(event) => {
                    if (missedPhoto.current && event.detail) {
                      event.preventDefault();
                      return;
                    }
                    const button = opener.current!;
                    const rect = button.getBoundingClientRect();
                    if (button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))) return;
                    // Native label activation would scroll to the offscreen pill.
                    event.preventDefault();
                    heroReturn.current = event.currentTarget.closest("figure");
                    setOpen("view");
                  }}>
                  <PhotoImg src={current.image_url} alt={`Photo: ${current.source_name}`} priority onFailure={setFailedSrc} />
                </label>
                <PhotoWash key={current.image_url} />
              </>
            )}
          </div>
          <figcaption>
            <a className="record-photo-link" href={current.url} target="_blank" rel="noopener noreferrer" aria-live="polite"
              aria-label={current.title ? `Via ${current.source_name} · ${current.title}` : undefined}>
              <PhotoMark photo={current} />
              <span>Via <bdi>{current.source_name}</bdi></span>
              <ArrowUpRight size={14} />
            </a>
            <button id={viewerId} ref={opener} type="button" className="record-photos"
              aria-label={n > 1 ? `Open photo viewer · ${n} photos` : "Open photo viewer"}
              aria-haspopup="dialog" onClick={(event) => {
                heroReturn.current = event.currentTarget;
                setOpen("view");
              }}>
              <ReaderIcon name="photographs" size={17} />
              {n > 1 && `${n} photos`}
            </button>
          </figcaption>
        </figure>
      ) : <Stage {...shared} opener={opener} onOpen={() => setOpen("view")} />}
      {open && (
        <ReaderSheet title="Report photographs" onClose={() => setOpen("return")} returnTo={hero ? heroReturn : opener}>
          <div ref={viewer}><Stage {...shared} /></div>
        </ReaderSheet>
      )}
    </div>
  );
}

/** Reuse the decoded image for faint exterior colour only. A single row or
 * column discards detail before diffusion. No pixel readback or second URL. */
function PhotoWash() {
  const wash = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = wash.current!;
    const frame = node.parentElement!;
    const image = frame.querySelector("img");
    if (!image || !window.ResizeObserver) return;
    let painted = false;
    const fit = () => {
      const w = image.naturalWidth, h = image.naturalHeight;
      // Dimensions can arrive in the first chunk, before pixels are usable.
      if (!image.complete || !w || !h) return;
      // Letterboxing keeps the neutral surround. Fit never changes the
      // original's size, crop, position or motion.
      const { width, height } = frame.getBoundingClientRect();
      const scale = Math.min(1, width / w, height / h);
      if (!scale || width - w * scale > 1 || height - h * scale > 1) {
        node.hidden = true;
        return;
      }
      if (!painted) {
        const [left, top, bottom] = Array.from(node.querySelectorAll("canvas"), c => c.getContext("2d"));
        if (!left || !top || !bottom) return;
        const band = Math.max(1, Math.round(Math.min(w, h) / 32));
        left.drawImage(image, 0, 0, band, h, 0, 0, 1, left.canvas.height);
        top.drawImage(image, 0, 0, w, band, 0, 0, top.canvas.width, 1);
        bottom.drawImage(image, 0, h - band, w, band, 0, 0, bottom.canvas.width, 1);
        painted = true;
      }
      node.hidden = false;
    };
    const resize = new ResizeObserver(fit);
    resize.observe(frame);
    image.addEventListener("load", fit);
    return () => {
      resize.disconnect();
      image.removeEventListener("load", fit);
    };
  }, []);

  return (
    <span className="record-wash" ref={wash} aria-hidden="true" hidden>
      <span className="wash-left"><canvas width={1} height={12} /></span>
      <span className="wash-top"><canvas width={16} height={1} /></span>
      <span className="wash-bottom"><canvas width={16} height={1} /></span>
    </span>
  );
}

function PhotoMark({ photo }: { photo: DeckPhoto }) {
  const code = photo.code && photo.code.length <= 4 ? photo.code : fallbackCode(photo.source_name);
  return <OutletIcon publisher={photo.publisher} domain={photo.domain} code={code} name={photo.source_name} />;
}

function Stage({ photos, i, show, direction, opener, onOpen, failedSrc, setFailedSrc }: {
  photos: DeckPhoto[];
  i: number;
  show: (index: number) => void;
  direction: number;
  failedSrc: string | null;
  setFailedSrc: (src: string | null) => void;
  opener?: React.RefObject<HTMLButtonElement | null>;
  onOpen?: () => void;
}) {
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const strip = useRef<HTMLDivElement>(null);
  const current = photos[i];
  const failed = current.image_url === failedSrc;
  const initial = useRef(true);
  useEffect(() => { initial.current = false; }, []);
  const n = photos.length;
  const label = `Photo ${i + 1} of ${n}: ${current.source_name}`;
  useEffect(() => {
    // Scroll only this strip. scrollIntoView can also move the record behind a dialog.
    const rail = strip.current;
    const thumb = rail?.children[i];
    if (!rail || !thumb) return;
    const a = rail.getBoundingClientRect(), b = thumb.getBoundingClientRect();
    if (b.left < a.left || b.right > a.right) rail.scrollLeft += (b.left + b.right - a.left - a.right) / 2;
  }, [i]);

  return (
    <figure className={`report-gallery ${onOpen ? "" : "photo-viewer"}`} aria-label="Photographs from the reports">
      <div className="photo-panels" role="group" aria-label={label}>
        <div className="photo-stage"
          onPointerDown={(e) => {
            if (e.button !== 0 || e.isPrimary === false) return;
            swiped.current = false;
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            // Keep ordinary taps on their button, including Retry in the viewer.
            const button = (e.target as HTMLElement).closest("button");
            (button ?? e.currentTarget).setPointerCapture?.(e.pointerId);
          }}
          onPointerCancel={() => { drag.current = null; }}
          onPointerUp={(e) => {
            const start = drag.current;
            if (!start || e.pointerId !== start.id) return;
            drag.current = null;
            const dx = e.clientX - start.x;
            const distance = Math.abs(dx);
            swiped.current = distance > 8;
            if (distance >= 46 && distance > Math.abs(e.clientY - start.y)) show(i + (dx < 0 ? 1 : -1));
          }}>
          <div key={current.image_url} className="photo-slide" data-direction={initial.current ? 0 : direction}>
            {failed ? <span className="photo-missing" role="status">Photo unavailable</span> : (
              <PhotoImg src={current.image_url} alt={`Photo: ${current.source_name}`} eager onFailure={setFailedSrc} />
            )}
          </div>
          {(onOpen || failed) && (
            <button ref={opener} type="button" className="photo-open" aria-label={failed ? "Retry photo" : "Open photo viewer"}
              aria-haspopup={failed ? undefined : "dialog"}
              onClick={(e) => {
                if (e.detail && swiped.current) return;
                if (!failed) return onOpen?.();
                // The viewer has no opener of its own. Keep focus in the
                // dialog when retry replaces its temporary button.
                if (!onOpen) {
                  const next = strip.current?.children[i] ?? e.currentTarget.closest("dialog")?.querySelector("button");
                  if (next instanceof HTMLElement) next.focus({ preventScroll: true });
                }
                setFailedSrc(null);
              }}>
              {failed && <span>Retry</span>}
            </button>
          )}
        </div>
        {onOpen && [1, 2].slice(0, n - 1).map((offset) => {
          const j = (i + offset) % n;
          const p = photos[j];
          return (
            <button key={p.image_url} className="photo-panel" type="button" aria-label={`Show photo from ${p.source_name}`}
              onClick={() => { show(j); opener?.current?.focus({ preventScroll: true }); }}>
              <PhotoImg src={p.image_url} alt="" />
              <PhotoMark photo={p} />
            </button>
          );
        })}
      </div>
      {n > 1 && (
        <div className="photo-controls">
          <button type="button" className="reader-icon-button" aria-label="Previous photo" onClick={() => show(i - 1)}><ArrowLeft /></button>
          <div className="photo-strip" ref={strip}>
            {photos.map((p, j) => (
              <button key={p.image_url} type="button" onClick={() => show(j)}
                aria-label={`Photo ${j + 1}: ${p.source_name}`} aria-current={i === j ? "true" : undefined}>
                {p.image_url === failedSrc ? <span className="photo-missing" /> : <PhotoImg src={p.image_url} alt="" />}
              </button>
            ))}
          </div>
          <button type="button" className="reader-icon-button" aria-label="Next photo" onClick={() => show(i + 1)}><ArrowRight /></button>
        </div>
      )}
      <figcaption aria-live="polite" aria-atomic="true">
        <div className="photo-credit">
          <PhotoMark photo={current} />
          <span>Photo via <bdi>{current.source_name}</bdi>{current.language && ` · ${langName(current.language)}`}</span>
          <span>{i + 1} / {n}</span>
        </div>
        <a href={current.url} target="_blank" rel="noopener noreferrer">
          <span {...textAttrs(current.language)}>{current.title || "Their report"}</span> <ArrowUpRight size={16} />
        </a>
      </figcaption>
    </figure>
  );
}
