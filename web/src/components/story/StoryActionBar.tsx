import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { PrismMark } from "@/components/PrismMark";
import { ReaderButton } from "@/components/reader/Actions";
import { ShareButton } from "@/components/ShareButton";
import { cameFromInside } from "@/lib/nav";
import { jumpTo, SectionMenu, type NavItem, useRecordNavigation } from "./StoryNav";

export function StoryActionBar({ items, linked, storyLink, reports, onAsk, url, title }: {
  items: NavItem[];
  linked: boolean;
  storyLink: React.ReactNode;
  reports: number;
  onAsk: () => void;
  url: string;
  title: string;
}) {
  const router = useRouter();
  const [internal, setInternal] = useState(false);
  useLayoutEffect(() => { setInternal(cameFromInside()); }, [url]);
  const { folded, progress, sections } = useRecordNavigation(items);
  return (
    <div className="record-mast" data-folded={folded}>
      <div className="record-wrap">
        <Link href={linked ? "/trending" : "/feed"} className="record-back"
          aria-label={internal ? "Back" : linked ? "Back to Stories" : "Back to Today"}
          onClick={(event) => {
            if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && cameFromInside()) {
              event.preventDefault();
              router.back();
            }
          }}>
          <ArrowLeft size={18} />
        </Link>
        <button type="button" aria-label="Prism · Back to top" className="record-brand" onClick={() => jumpTo("record-top")}>
          <PrismMark size={24} /> <span>Prism</span>
          {folded && <bdi className="record-mini">{title}</bdi>}
        </button>
        <ReaderButton icon="discuss" variant="chip" label="Ask Prism" onClick={onAsk}
          aria-label={`Ask Prism · ${reports} ${reports === 1 ? "report" : "reports"}`} />
        <ShareButton url={url} title={title} />
        <SectionMenu storyLink={storyLink}>{!folded && sections}</SectionMenu>
      </div>
      {folded && sections}
      <div ref={progress} className="sc-progress" role="progressbar" aria-label="Reading progress" aria-valuenow={0} />
    </div>
  );
}
