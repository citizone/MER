import type { EntitySeoData } from "./platform-seo";

/**
 * Internal linking engine (PSEO-12). Suggestions are deterministic:
 * for a target page, candidate source pages are scored by topical
 * overlap (shared title/description tokens), same-module affinity
 * and how few outbound links the source already carries; orphan
 * pages (no inbound links) are boosted as targets because linking
 * to them is what un-orphans them. The link graph snapshot is the
 * same data the audit uses for orphan and dangling-link checks.
 */

export interface LinkGraph {
  nodes: { path: string; module: string; inbound: number; outbound: number }[];
  edges: { from: string; to: string }[];
}

export function buildLinkGraph(entities: readonly EntitySeoData[]): LinkGraph {
  const known = new Set(entities.map((entity) => entity.path));
  const inbound = new Map<string, number>();
  const edges: { from: string; to: string }[] = [];
  for (const entity of entities) {
    for (const target of entity.linksTo) {
      if (!known.has(target) || target === entity.path) continue;
      edges.push({ from: entity.path, to: target });
      inbound.set(target, (inbound.get(target) ?? 0) + 1);
    }
  }
  const nodes = entities
    .map((entity) => ({
      path: entity.path,
      module: entity.module,
      inbound: inbound.get(entity.path) ?? 0,
      outbound: entity.linksTo.filter(
        (target) => known.has(target) && target !== entity.path,
      ).length,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
  edges.sort(
    (a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to),
  );
  return { nodes, edges };
}

function tokensOf(entity: EntitySeoData): Set<string> {
  const text = `${entity.title ?? ""} ${entity.description ?? ""} ${entity.vars.name ?? ""}`;
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9à-ỹ]+/i)
      .filter((token) => token.length >= 3),
  );
}

export interface LinkSuggestion {
  /** Page that should carry the new link. */
  fromPath: string;
  /** Page the link should point at. */
  toPath: string;
  score: number;
  reasons: string[];
}

export function suggestLinks(input: {
  entities: readonly EntitySeoData[];
  /** The page needing inbound links; suggestions are sources for it. */
  targetPath: string;
  limit?: number;
}): LinkSuggestion[] {
  const target = input.entities.find(
    (entity) => entity.path === input.targetPath,
  );
  if (!target) return [];
  const limit = input.limit ?? 5;
  const targetTokens = tokensOf(target);
  const graph = buildLinkGraph(input.entities);
  const inboundOf = new Map(
    graph.nodes.map((node) => [node.path, node.inbound] as const),
  );
  const suggestions: LinkSuggestion[] = [];
  for (const candidate of input.entities) {
    if (candidate.path === target.path) continue;
    if (candidate.linksTo.includes(target.path)) continue;
    const reasons: string[] = [];
    let score = 0;
    const shared = [...tokensOf(candidate)].filter((token) =>
      targetTokens.has(token),
    );
    if (shared.length > 0) {
      score += shared.length;
      reasons.push(`shared topics: ${shared.slice(0, 3).join(", ")}`);
    }
    if (candidate.module === target.module) {
      score += 2;
      reasons.push("same module");
    }
    const outbound = candidate.linksTo.length;
    if (outbound <= 2) {
      score += 1;
      reasons.push("source page carries few outbound links");
    }
    if ((inboundOf.get(target.path) ?? 0) === 0) {
      score += 2;
      reasons.push("target is an orphan page");
    }
    if (score > 0) {
      suggestions.push({
        fromPath: candidate.path,
        toPath: target.path,
        score,
        reasons,
      });
    }
  }
  suggestions.sort(
    (a, b) => b.score - a.score || a.fromPath.localeCompare(b.fromPath),
  );
  return suggestions.slice(0, limit);
}
