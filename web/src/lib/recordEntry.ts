import { navigationLink } from "./nav";

// A native view transition suppresses hit testing while its update waits for
// Next. Keep the outgoing page live. Animate only the composed destination,
// from NavMemory's layout effect before its first paint.
export function watchRecordEntry() {
  let pending: string | undefined;
  let fade: Animation | undefined;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const cancel = () => {
    pending = undefined;
    fade?.cancel();
    fade = undefined;
  };
  const click = (event: MouseEvent) => {
    cancel();
    const link = navigationLink(event);
    if (!link || !event.detail || reduced.matches || !link.closest("main")) return;
    if (/^\/(feed|sector|trending)(\/|$)/.test(location.pathname) && /^\/story\/[^/]+$/.test(link.pathname)) {
      pending = link.pathname;
    }
  };

  document.addEventListener("click", click, true);
  window.addEventListener("popstate", cancel);
  window.addEventListener("pagehide", cancel);
  window.addEventListener("keydown", cancel, true);
  window.addEventListener("pointerdown", cancel, true);
  return {
    commit(path: string) {
      const entering = pending === path;
      cancel();
      if (!entering || reduced.matches) return;
      const animation = document.documentElement.animate?.(
        [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" },
      );
      if (!animation) return;
      fade = animation;
      const clear = () => { if (fade === animation) fade = undefined; };
      // cancel() rejects finished. Settle only the animation we started.
      animation.finished.then(clear, clear);
    },
    dispose() {
      cancel();
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", cancel);
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("keydown", cancel, true);
      window.removeEventListener("pointerdown", cancel, true);
    },
  };
}
