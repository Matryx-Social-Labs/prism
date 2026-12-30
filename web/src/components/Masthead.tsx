"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { PrismMark } from "@/components/PrismMark";
import { ThemeToggle } from "@/components/ThemeToggle";

export const ReaderTitle = createContext("");

// Keep the slot in flow at its full height. Only the glass over the scrolling
// page contracts. Accumulate slow movement but ignore sub-threshold jitter.
export function Masthead({ dateline, datelineM, datelineS, right }: {
  dateline: string | null;
  datelineM?: string | null;
  datelineS?: string | null;
  right?: React.ReactNode;
}) {
  const title = useContext(ReaderTitle);
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    let previous = 0;
    const update = () => {
      const y = Math.max(0, window.scrollY);
      if (y > 38 && Math.abs(y - previous) <= 5) return;
      setFolded(y > 38 && y > previous);
      previous = y;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [title]);

  const m = datelineM ?? dateline;
  return (
    <header className="p-masthead reader-mast" data-folded={folded}>
      <div>
        <Link href="/feed" className="reader-brand" aria-label="Prism · Today">
          <PrismMark size={32} />
          <span>Prism</span>
        </Link>
        <span className="reader-title" aria-hidden>{title}</span>
        <span className="reader-date">
          <span className="p-dateline__l">{dateline}</span>
          <span className="p-dateline__m">{m}</span>
          <span className="p-dateline__s">{datelineS ?? m}</span>
        </span>
        {right}
        <ThemeToggle />
      </div>
    </header>
  );
}
