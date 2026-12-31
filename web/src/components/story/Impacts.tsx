import { EntityText } from "@/components/EntityText";
import { ArrowDown, ArrowUp, Dash } from "@/components/icons";
import type { EntityOut, ImpactOut, SpeakerClaims } from "@/lib/api";

const WORD: Record<string, string> = { positive: "Up", negative: "Down", mixed: "Mixed" };

// Group like consequences, keeping an explicitly linked follow-on with
// its cause even when the wire order is reversed. Never infer a parent.
function consequences(impacts: ImpactOut[]) {
  const ids = new Set(impacts.map(i => i.id));
  const children = new Map<string, ImpactOut[]>();
  const groups = new Map<string, { impact: ImpactOut; depth: number }[]>();
  const seen = new Set<string>();
  for (const item of impacts) {
    const parent = item.parent_impact_id;
    if (!parent || !ids.has(parent)) continue;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent)!.push(item);
  }
  function add(impact: ImpactOut, group: string, depth: number) {
    if (seen.has(impact.id)) return;
    seen.add(impact.id);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push({ impact, depth });
    for (const child of children.get(impact.id) ?? []) add(child, group, depth + 1);
  }
  for (const item of impacts) {
    if (!item.parent_impact_id || !ids.has(item.parent_impact_id)) add(item, item.effect, 0);
  }
  // Keep malformed cycles readable without inventing a causal order.
  for (const item of impacts) {
    if (!seen.has(item.id)) children.delete(item.id);
  }
  for (const item of impacts) add(item, item.effect, 0);
  return groups;
}

export function Impacts({ impacts, entities = [], claims }: {
  impacts: ImpactOut[]; entities?: EntityOut[]; claims?: SpeakerClaims[];
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {Array.from(consequences(impacts), ([effect, rows]) => (
        <div key={effect} className="min-w-0 break-words">
          <h3 className="mb-2 font-semibold first-letter:uppercase">{effect.replaceAll("_", " ")}</h3>
          <ul>
            {rows.map(({ impact, depth }) => (
              <li key={impact.id} className="flex items-start gap-3 border-t py-3"
                style={{ borderColor: "var(--reader-hair)", marginInlineStart: Math.min(depth, 2) * 16 }}>
                <span className="grid w-8 shrink-0 justify-items-center" aria-label={impact.direction ?? "direction unknown"}>
                  {impact.direction === "negative" ? <ArrowDown size={16} /> : impact.direction === "positive" ? <ArrowUp size={16} /> : <Dash size={16} />}
                  {impact.direction && <span className="p-count" aria-hidden>{WORD[impact.direction]}</span>}
                </span>
                <div className="grid min-w-0 gap-1">
                  {depth > 0 && <span className="reader-meta">Follow-on · {impact.effect.replaceAll("_", " ")}</span>}
                  <EntityText text={impact.entity_name || "Affected party"} entities={entities} claims={claims} />
                  {impact.horizon && <span className="reader-meta">{impact.horizon}</span>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
