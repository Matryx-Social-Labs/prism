import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { PrismMark } from "@/components/PrismMark";
import { Orb, type Phase } from "@/components/AskBar";
import { ShareButton } from "@/components/ShareButton";
import { cameFromInside } from "@/lib/nav";
import { SectionMenu, type NavItem } from "./StoryNav";

export function StoryActionBar({ items, reports, askOpen, phase, onAsk, url, title }: {
  items: NavItem[];
  reports: number;
  askOpen: boolean;
  phase: Phase;
  onAsk: () => void;
  url: string;
  title: string;
}) {
  const router = useRouter();
  return (
    <div className="record-mast">
      <div className="record-wrap">
        <Link href="/feed" className="record-back" aria-label="Back"
          onClick={(event) => {
            if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && cameFromInside()) {
              event.preventDefault();
              router.back();
            }
          }}>
          <ArrowLeft size={18} />
        </Link>
        <Link href="/feed" aria-label="Prism · Today" className="record-brand">
          <PrismMark size={24} /> <span>Prism</span>
        </Link>
        <button id="ask" type="button" className="reader-action reader-chip" onClick={onAsk}
          aria-expanded={askOpen} aria-haspopup="dialog" aria-controls={askOpen ? "ask-conversation" : undefined}
          aria-label={`Ask Prism · ${reports} ${reports === 1 ? "report" : "reports"}`}>
          <Orb phase={phase} /><span className="reader-label">Ask Prism</span>
        </button>
        <ShareButton url={url} title={title} />
        <SectionMenu items={items} />
      </div>
    </div>
  );
}
