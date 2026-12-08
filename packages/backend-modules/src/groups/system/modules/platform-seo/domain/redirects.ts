import type { RedirectRule } from "./platform-seo";

/**
 * Redirect registry rules (PSEO-04): the shared registry forbids
 * chains and loops outright — Google treats both as crawl waste and
 * they are the two classic ways a site-wide redirect table rots.
 * Registration validates the candidate against the tenant's existing
 * rules:
 *  - a rule whose target is itself the source of another rule is a
 *    CHAIN (the target must be pointed at the final URL instead);
 *  - following targets from the candidate's own source back to its
 *    source is a LOOP;
 *  - a rule pointing at a path another rule marks 410 Gone is a
 *    chain into a dead end and is rejected the same way.
 */

export type RedirectProblem =
  { kind: "loop"; detail: string } | { kind: "chain"; detail: string };

export function analyseRedirect(
  existing: readonly RedirectRule[],
  candidate: { fromPath: string; toPath: string; statusCode: 301 | 410 },
): RedirectProblem | undefined {
  if (candidate.statusCode === 410) return undefined;
  if (candidate.fromPath === candidate.toPath) {
    return {
      kind: "loop",
      detail: `Redirect ${candidate.fromPath} points at itself`,
    };
  }
  const bySource = new Map(
    existing.map((rule) => [rule.fromPath, rule] as const),
  );
  // Chain: the target is already a redirect source.
  const next = bySource.get(candidate.toPath);
  if (next) {
    return {
      kind: "chain",
      detail:
        next.statusCode === 410
          ? `Target ${candidate.toPath} is marked 410 Gone by another rule`
          : `Target ${candidate.toPath} already redirects to ${next.toPath}; point ${candidate.fromPath} at the final URL instead`,
    };
  }
  // Loop: walking the chain starting at the target returns to the source.
  let cursor: string | undefined = candidate.toPath;
  const seen = new Set<string>();
  while (cursor !== undefined) {
    if (cursor === candidate.fromPath) {
      return {
        kind: "loop",
        detail: `Redirect ${candidate.fromPath} -> ${candidate.toPath} closes a loop`,
      };
    }
    if (seen.has(cursor)) break;
    seen.add(cursor);
    cursor = bySource.get(cursor)?.toPath;
  }
  return undefined;
}

/** The HTTP decision for one path against slugs + redirects (PSEO-03). */
export interface PathDecision {
  action: "serve" | "redirect" | "gone" | "not-found";
  statusCode: 200 | 301 | 410 | 404;
  location?: string;
}

export function decidePath(input: {
  path: string;
  slugStatus?: "active" | "gone";
  redirects: readonly RedirectRule[];
}): PathDecision {
  if (input.slugStatus === "active")
    return { action: "serve", statusCode: 200 };
  if (input.slugStatus === "gone") return { action: "gone", statusCode: 410 };
  const rule = input.redirects.find((r) => r.fromPath === input.path);
  if (rule) {
    if (rule.statusCode === 410) return { action: "gone", statusCode: 410 };
    return {
      action: "redirect",
      statusCode: 301,
      location: rule.toPath,
    };
  }
  return { action: "not-found", statusCode: 404 };
}
