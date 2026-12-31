"use client";

import { useState } from "react";
import { Ago } from "@/components/Ago";
import { ArrowUpRight, XIcon } from "@/components/icons";
import type { XPostOut } from "@/lib/api";

// Matching, account eligibility, deletion and ordering belong to the server.
// Use the same displayable list for the section and its navigation count.
export function visibleXPosts(posts?: XPostOut[] | null): XPostOut[] {
  if (process.env.NEXT_PUBLIC_X_POSTS === "0") return [];
  return (posts ?? []).filter(p =>
    p.text.trim() && /^[A-Za-z0-9_]+$/.test(p.handle) && /^[A-Za-z0-9_-]+$/.test(p.post_id)
    && p.url === `https://x.com/${p.handle}/status/${p.post_id}`
    && Number.isFinite(Date.parse(p.created_at))
  );
}

function Avatar({ post }: { post: XPostOut }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (post.profile_image_url && post.profile_image_url !== failedUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={post.profile_image_url} alt="" width={32} height={32} className="h-8 w-8 rounded-full grayscale" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(post.profile_image_url ?? undefined)} />;
  }
  return (
    <span className="p-monogram" style={{ width: 32, height: 32, fontSize: 10 }} aria-hidden>
      {post.handle.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** Full original text in the served order, separate from publisher evidence. */
export function XPosts({ posts }: { posts: XPostOut[] }) {
  if (!posts.length) return null;
  return (
    <ol className="grid min-w-0 gap-3">
      {posts.map(p => {
        const profile = `https://x.com/${p.handle}`;
        return (
          <li key={p.post_id} className="p-card grid min-w-0 gap-2.5" data-testid="x-post">
            <div className="flex items-center gap-2.5">
              <a href={profile} aria-label={`${p.name} @${p.handle}`} target="_blank" rel="noopener noreferrer" className="group flex min-h-reader-size-target min-w-reader-size-target flex-1 items-center gap-2.5">
                <span className="shrink-0"><Avatar post={p} /></span>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span dir="auto" className="block font-semibold group-hover:underline">{p.name}</span>
                  <span dir="ltr" className="block font-mono text-reader-role-meta text-reader-ink-2">@{p.handle}</span>
                </span>
              </a>
              <span className="inline-flex shrink-0 text-reader-ink-2" aria-label="X">
                <XIcon size={14} />
              </span>
            </div>
            <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere] font-reader-font-reading text-reader-reading-body leading-reader-line-height-reading">
              {p.text}
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="p-count inline-flex min-h-reader-size-target min-w-reader-size-target items-center">
                <Ago iso={p.created_at} />
              </a>
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex min-h-reader-size-target min-w-reader-size-target items-center gap-1 font-semibold text-reader-action">
                View on X <ArrowUpRight size={13} />
              </a>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
