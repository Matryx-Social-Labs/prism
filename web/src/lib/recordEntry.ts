import { navigationLink } from "./nav";

// Observe Next's navigation, never dispatch a second push or hold up the link.
// Resolve the browser's root snapshot on the matching commit. A slow request
// must release the old page promptly, then fade the composed result at commit.
export function watchRecordEntry() {
  let pending: { path: string; finish: () => void; cancel: () => void } | undefined;
  const cancel = () => pending?.cancel();
  const click = (event: MouseEvent) => {
    cancel();
    const link = navigationLink(event);
    if (!link || !event.detail || !/^\/(feed|sector|trending)(\/|$)/.test(location.pathname) ||
        !/^\/story\/[^/]+$/.test(link.pathname) || !link.closest("main") ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = document.documentElement;
    let view: ViewTransition | undefined;
    let fade: Animation | undefined;
    let release: () => void;
    const committed = new Promise<void>((resolve) => { release = resolve; });
    const clear = () => {
      if (pending !== entry) return;
      clearTimeout(expiry);
      clearTimeout(timeout);
      pending = undefined;
      delete root.dataset.openRecord;
    };
    const entry = {
      path: link.pathname,
      cancel() {
        clear();
        view?.skipTransition();
        fade?.cancel();
        release();
      },
      finish() {
        clearTimeout(timeout);
        release();
        if (!view) {
          fade = root.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
          if (fade) fade.finished.then(clear, clear);
          else clear();
        }
      },
    };
    pending = entry;
    const expiry = setTimeout(cancel, 10000);
    const timeout = setTimeout(() => {
      const old = view;
      view = undefined;
      old?.skipTransition();
      delete root.dataset.openRecord;
      release();
    }, 350);
    if (!document.startViewTransition) return;
    root.dataset.openRecord = "";
    try {
      const transition = document.startViewTransition(() => committed);
      view = transition;
      const done = () => { if (transition === view) clear(); };
      transition.finished.then(done, done);
    } catch {
      delete root.dataset.openRecord;
    }
  };
  document.addEventListener("click", click, true);
  window.addEventListener("popstate", cancel);
  window.addEventListener("pagehide", cancel);
  window.addEventListener("keydown", cancel, true);
  window.addEventListener("pointerdown", cancel, true);
  return {
    commit(path: string) {
      if (pending?.path === path) pending.finish();
      else cancel();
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
