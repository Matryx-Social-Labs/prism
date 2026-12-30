import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { readerTokens } from "@prism/tokens/reader";

/** Non-modal controls close on departure without stealing the next target's focus. */
export function useDisclosure() {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  function dismiss() {
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (root.current?.contains(document.activeElement)) dismiss();
      else setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  // Keep the preferred side unless it would put actions beyond the viewport.
  useLayoutEffect(() => {
    const panel = root.current?.querySelector<HTMLElement>("[role=menu], [role=tooltip]");
    if (!open || !panel) return;
    const inset = readerTokens.primitive.space[2];
    function place() {
      if (!panel) return;
      // Rects use viewport coordinates. The panel's CSS lengths are local.
      const zoom = panel.currentCSSZoom || 1;
      panel.style.setProperty("--reader-popup-limit", `${(window.innerWidth - 2 * inset) / zoom}px`);
      panel.style.marginInlineStart = "";
      panel.removeAttribute("data-flip");
      const { left, right, top, bottom } = panel.getBoundingClientRect();
      const shift = Math.max(inset - left, Math.min(0, window.innerWidth - right - inset)) / zoom;
      panel.style.marginInlineStart = `${getComputedStyle(panel).direction === "rtl" ? -shift : shift}px`;
      if (panel.role === "tooltip" ? top < inset : bottom > window.innerHeight - inset) {
        panel.setAttribute("data-flip", "");
      }
    }
    place();
    // WebKit can finish reflowing a zoomed trigger after the opening keydown.
    const frame = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  return { root, trigger, open, setOpen, dismiss };
}
