import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { PrismMark } from "@/components/PrismMark";
import { ReaderButton } from "@/components/reader/Actions";
import { ShareButton } from "@/components/ShareButton";
import { cameFromInside } from "@/lib/nav";
import { SectionMenu, type NavItem } from "./StoryNav";

export function StoryActionBar({ items, reports, onAsk, url, title }: {
  items: NavItem[];
  reports: number;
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
          <ArrowLeft size={18} /> <span className="hidden lg:inline">Back</span>
        </Link>
        <Link href="/feed" aria-label="Prism · Today" className="record-brand">
          <PrismMark size={24} /> <span>Prism</span>
        </Link>
        <ReaderButton icon="discuss" variant="chip" label="Ask Prism" onClick={onAsk}
          aria-label={`Ask Prism · ${reports} ${reports === 1 ? "report" : "reports"}`} />
        <ShareButton url={url} title={title} />
        <SectionMenu items={items} />
      </div>
    </div>
  );
}
