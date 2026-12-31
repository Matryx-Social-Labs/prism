"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ReaderIcon } from "@/components/icons";
import { destinations, readerDestination, topIfHere } from "@/lib/nav";

/** One landmark and one tab order as the dock becomes a top bar, then a rail. */
export function BottomTabBar() {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  const current = readerDestination(pathname);

  useEffect(() => {
    function search(event: KeyboardEvent) {
      if (event.defaultPrevented || event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest("input, textarea, select, dialog, [role=dialog]"))) return;
      event.preventDefault();
      const field = document.querySelector<HTMLElement>('#main-content [role="searchbox"]');
      if (field) field.focus();
      else document.querySelector<HTMLElement>('.reader-nav a[href="/search"]')?.click();
    }
    if (!current) return;
    const viewport = window.visualViewport;
    const resize = () => {
      const inset = viewport ? window.innerHeight - viewport.height - viewport.offsetTop : 0;
      const keyboard = inset > 100 && viewport?.scale === 1 && document.activeElement?.matches("input, textarea, [contenteditable=true]");
      nav.current?.toggleAttribute("data-keyboard", !!keyboard);
    };
    const bar = nav.current;
    const main = document.querySelector<HTMLElement>("main[data-reader]");
    const observer = bar && typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => {
      // A second row at enlarged text needs the same bottom clearance as the dock.
      const height = bar.offsetHeight;
      if (height && window.matchMedia("(max-width: 599px)").matches) {
        main?.style.setProperty("--tabbar", `${Math.max(86, height + 20)}px`);
      } else main?.style.removeProperty("--tabbar");
    }) : null;
    if (bar) observer?.observe(bar);
    resize();
    viewport?.addEventListener("resize", resize);
    window.addEventListener("keydown", search);
    return () => {
      observer?.disconnect();
      main?.style.removeProperty("--tabbar");
      viewport?.removeEventListener("resize", resize);
      window.removeEventListener("keydown", search);
    };
  }, [current]);

  if (!current) return null;
  return (
    <nav ref={nav} data-reader="" className="reader-nav" aria-label="Primary">
      {destinations.map(({ href, label, icon }) => (
        <Link key={href} href={href} aria-current={href === current.href ? "page" : undefined}
          onClick={(event) => topIfHere(event, pathname, href)}>
          <ReaderIcon name={icon} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
