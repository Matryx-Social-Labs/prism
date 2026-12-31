import {
  fetchStoryDevelopments, fetchTrendingStory,
  type StoryDevelopment, type StoryDevelopmentsPage, type TrendingStoryDetail,
} from "./api";
import { canonicalUuid, isStorySlug, publication, verifiedMembers } from "./arc";

// The largest group we can cross-check in one detail response. Bound both
// requests (default pages of 30) and the number of rows mounted on a record.
const MAX_MEMBERS = 100;
const MAX_PAGES = Math.ceil(MAX_MEMBERS / 30);

function sameMember(a: StoryDevelopment, b: StoryDevelopment) {
  return canonicalUuid(a.id) === b.id && a.first_published_at === b.first_published_at;
}

function complete(detail: TrendingStoryDetail, currentId?: string) {
  const group = verifiedMembers(detail, currentId);
  if (!group || group.members.some((d) => !d.first_published_at || typeof d.title !== "string" || !d.title.trim())) return null;
  const latest = group.members[group.members.length - 1];
  if (detail.latest && !sameMember(detail.latest, latest)) return null;
  if (detail.first && !sameMember(detail.first, group.members[0])) return null;
  return group;
}

/** Only the detail endpoint identifies the surviving story. Older pages
 * contain just developments and next_before, with no snapshot or total. */
export async function resolveStory(slug: string, signal: AbortSignal, currentId?: string) {
  if (signal.aborted || !isStorySlug(slug) || (currentId !== undefined && !canonicalUuid(currentId))) return null;
  const detail = await fetchTrendingStory(slug, { signal });
  if (signal.aborted || !detail || !canonicalUuid(detail.id)) return null;
  const canonical = detail.canonical_slug;
  if (!isStorySlug(canonical) || (detail.slug !== slug && detail.slug !== canonical)) return null;
  if (detail.status !== "active" && detail.status !== "dormant") return null;
  const total = detail.counts?.developments;
  if (!Number.isSafeInteger(total) || total < 2) return null;
  const link = { slug: canonical, indexable: detail.indexable };
  if (detail.boundary_status === "provisional") return { ...link, kind: "provisional" as const };
  if (detail.boundary_status !== "verified") return null;
  if (total > MAX_MEMBERS) return { ...link, kind: "link" as const };

  const rows: StoryDevelopment[] = [];
  const ids = new Set<string>();
  const cursors = new Set<string>();
  let page: StoryDevelopmentsPage = detail;
  while (true) {
    const { developments, next_before: before } = page;
    if (!Array.isArray(developments) || !developments.length || rows.length + developments.length > total) return null;
    for (const row of developments) {
      const id = canonicalUuid(row?.id);
      if (!id || ids.has(id) || !publication(row.first_published_at)) return null;
      ids.add(id);
      rows.push(row);
    }
    if (before === null) break;
    if (typeof before !== "string" || !before.trim() || cursors.has(before) || rows.length === total) return null;
    if (cursors.size >= MAX_PAGES - 1) return null;
    cursors.add(before);
    page = await fetchStoryDevelopments(canonical, { before, signal });
    if (signal.aborted) return null;
  }

  let group = complete({ ...detail, developments: rows, next_before: null }, currentId);
  if (!group) return null;
  let owner = detail;
  if (cursors.size || slug !== canonical) {
    // A merge or replacement can preserve the count and even both ends.
    // Recheck the entire walked membership against one canonical response.
    const fresh = await fetchTrendingStory(canonical, { limit: MAX_MEMBERS, signal });
    if (signal.aborted || !fresh || fresh.slug !== canonical || fresh.canonical_slug !== canonical ||
        fresh.status !== detail.status || fresh.counts?.developments !== total) return null;
    const checked = complete(fresh, currentId);
    if (!checked || checked.id !== group.id || group.members.some((row, i) => !sameMember(row, checked.members[i]))) return null;
    group = checked;
    owner = fresh;
  }

  const open = canonicalUuid(currentId);
  const members = group.members.map((row) => ({ ...row, is_current: row.id === open }));
  return {
    kind: "verified" as const, id: group.id, slug: canonical, indexable: owner.indexable,
    label: owner.label, members, selected: members.find((row) => row.id === open) ?? null, latest: members[members.length - 1],
    cast: owner.timeline_cast, related: owner.related,
  };
}

export type ResolvedStory = NonNullable<Awaited<ReturnType<typeof resolveStory>>>;
