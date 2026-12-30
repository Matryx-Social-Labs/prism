"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { arrivedByTraversal, notePath, readerDestination } from "@/lib/nav";
import { watchRecordEntry } from "@/lib/recordEntry";

export function NavMemory() {
  const pathname = usePathname();
  const watcher = useRef<ReturnType<typeof watchRecordEntry> | null>(null);
  useLayoutEffect(() => {
    watcher.current = watchRecordEntry();
    return () => watcher.current?.dispose();
  }, []);
  useLayoutEffect(() => {
    notePath(pathname);
    watcher.current?.commit(pathname);
    const main = document.getElementById("main-content");
    const list = readerDestination(pathname) || pathname.startsWith("/trending/");
    main?.toggleAttribute("data-list-return", !!list && arrivedByTraversal());
  }, [pathname]);
  return null;
}
