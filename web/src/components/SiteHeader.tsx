"use client";

// Reader routes own the adaptive navigation. Detail pages keep their
// compact Back bar and the site links at desktop widths.
import { usePathname } from "next/navigation";
import { readerDestination, withModifier } from "@/lib/nav";
import { ReaderTitle } from "@/components/Masthead";
import { Brand } from "@/components/Brand";
import { HeaderNav } from "@/components/HeaderNav";
import { ThemeToggle } from "@/components/ThemeToggle";

// On the phone these draw their own top: the masthead with the tab bar, or a back bar.
const APP_ROUTES = ["/feed", "/trending", "/pulse", "/search", "/sector", "/you", "/account", "/interests", "/watchlist", "/story", "/entity", "/subject", "/corrections", "/sources", "/privacy", "/terms", "/refunds",
  // 0.0.115.0's pages draw a back bar too: without them here the phone showed two lockups.
  "/grievance", "/delivery", "/press", "/for-publishers", "/state", "/archive"];

// Signing in and setting up a feed get the brand-only bar (Design System v2 ·
// Accounts board): no nav to wander off through, no "Sign in" on the sign-in page.
const BARE_ROUTES = ["/signin", "/auth", "/onboarding"];

// Tools with their own chrome: the founders' admin (the sidebar, Design System v2 ·
// AdminShell) and the labeller (its own bar: brand · Label · email). "/label" is a
// single-purpose task page opened from an unguessable link, often by someone who
// does not use Prism at all; the product nav is an invitation to leave in the
// middle of a judgement. No reader top bar over them, no reader footer under them.
export const OWN_CHROME = ["/admin", "/label"];

const under = (pathname: string, routes: string[]) => routes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/**
 * Pages whose phone chrome is this bar (the landing, /about, /plus): lockup · one control,
 * no theme toggle (Claude Design · screens/PhoneBar.html). The footer shows on a phone
 * exactly here, because its Appearance row is where the theme control went.
 */
export const hasPhoneBar = (pathname: string) => !under(pathname, [...APP_ROUTES, ...BARE_ROUTES, ...OWN_CHROME]);

export function SiteHeader() {
  const pathname = usePathname();
  if (under(pathname, OWN_CHROME)) return null;
  if (readerDestination(pathname)) return <HeaderNav />;
  if (under(pathname, BARE_ROUTES)) {
    return (
      <header className="glass sticky top-0 z-40 h-[var(--masthead)] border-b lg:h-[var(--topbar)]" style={{ borderColor: "var(--line)" }}>
        <div className="mx-auto flex h-full max-w-[var(--shell)] items-center gap-2 px-[var(--gutter)]">
          <Brand size={22} />
          <span className="flex-1" />
          <ThemeToggle />
        </div>
      </header>
    );
  }
  const isApp = under(pathname, APP_ROUTES);
  return (
    <header
      className={`${isApp ? "hidden lg:block" : ""} glass sticky top-0 z-40 h-[var(--masthead)] border-b sm:h-[var(--topbar)]`}
      style={{ borderColor: "var(--line)" }}
    >
      <div className="mx-auto flex h-full max-w-[var(--shell)] items-center gap-3 px-[var(--gutter)] sm:gap-5">
        {/* The phone bar (below 640) sets the lockup at 20, the tablet and desk bar at 24 (screens/PhoneBar.html). */}
        <span className="sm:hidden"><Brand size={20} /></span>
        <span className="hidden sm:block"><Brand size={24} /></span>
        <HeaderNav />
      </div>
    </header>
  );
}

/** Keep the native fallback, but don't push a new fragment entry over
 * the current record's origin or a filtered list's restoration state. */
export function SkipToContent() {
  return (
    <a href="#main-content"
      className="btn btn-primary fixed left-3 top-3 z-[100] -translate-y-20 focus:translate-y-0 !transition-none"
      onClick={event => {
        if (event.defaultPrevented || event.button !== 0 || withModifier(event)) return;
        const main = document.getElementById("main-content");
        if (!main) return;
        event.preventDefault();
        main.focus({ preventScroll: true });
        main.scrollIntoView({ block: "start", behavior: "instant" });
      }}>
      Skip to content
    </a>
  );
}

/** Opt in only the reader's content, keeping the shell out of auth and tools. */
export function ReaderMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const destination = readerDestination(pathname);
  return (
    <main id="main-content" tabIndex={-1} className="w-full flex-1 outline-none"
      data-reader={destination?.icon} data-record={/^\/story\/[^/]+$/.test(pathname) ? "" : undefined}>
      <ReaderTitle.Provider value={destination?.label ?? ""}>{children}</ReaderTitle.Provider>
    </main>
  );
}
